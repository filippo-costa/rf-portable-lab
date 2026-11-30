-- RF Portable Lab · Schema Supabase / PostgreSQL
-- ATTENZIONE: eseguire su un progetto Supabase nuovo, NON su database condivisi.
-- Tutte le prenotazioni e le approvazioni avvengono tramite RPC atomiche.
-- Un docente entra nella allowlist SOLO con inserimento amministrativo da SQL Editor.

create extension if not exists btree_gist;

create table if not exists public.resources (
  id integer primary key check (id between 1 and 10),
  code text not null unique,
  is_active boolean not null default true
);
insert into public.resources(id,code) select i,'RF-'||lpad(i::text,2,'0')
from generate_series(1,10) as i on conflict(id) do nothing;

create table if not exists public.teacher_allowlist (
  email text primary key,
  is_admin boolean not null default false,
  constraint email_is_normalized check (email = lower(btrim(email)))
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null,
  teacher_email text not null,
  course text not null check (char_length(btrim(course)) between 2 and 120),
  title text not null default 'Esercitazione RF',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  quantity integer not null check (quantity between 1 and 10),
  status text not null default 'active' check (status in ('active','cancelled')),
  created_at timestamptz not null default now(),
  check (starts_at < ends_at)
);

create table if not exists public.student_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null,
  student_email text not null,
  student_name text not null check (char_length(btrim(student_name)) between 2 and 120),
  activity text not null,
  notes text not null check (char_length(btrim(notes)) between 5 and 1200),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  resource_id integer references public.resources(id),
  admin_note text,
  created_at timestamptz not null default now(),
  check (starts_at < ends_at)
);

create table if not exists public.allocations (
  id bigint generated always as identity primary key,
  resource_id integer not null references public.resources(id),
  source_type text not null check (source_type in ('teacher','student')),
  source_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (starts_at < ends_at),
  unique (resource_id,source_type,source_id),
  constraint no_overlapping_resource_allocation exclude using gist
    (resource_id with =, tstzrange(starts_at,ends_at,'[)') with &&)
);
create index if not exists ix_allocations_time on public.allocations (starts_at,ends_at);
create index if not exists ix_bookings_teacher on public.bookings(teacher_id);
create index if not exists ix_requests_student on public.student_requests(student_id);

-- Politiche: il client può leggere solo i propri dati; ogni modifica passa per una RPC.
alter table public.resources enable row level security;
alter table public.teacher_allowlist enable row level security;
alter table public.bookings enable row level security;
alter table public.student_requests enable row level security;
alter table public.allocations enable row level security;

revoke all on public.resources, public.teacher_allowlist, public.bookings,
  public.student_requests, public.allocations from anon, authenticated;
grant select on public.resources to anon,authenticated;
grant select on public.bookings, public.student_requests to authenticated;

drop policy if exists resources_public_read on public.resources;
create policy resources_public_read on public.resources for select to anon,authenticated using (true);

create or replace function public.is_lab_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.teacher_allowlist t
    where t.email = pg_catalog.lower(coalesce(auth.jwt()->>'email','')) and t.is_admin
  )
$$;

create or replace function public.my_lab_role()
returns text language plpgsql stable security definer set search_path = ''
as $$
declare v_email text; v_admin boolean;
begin
  if auth.uid() is null then return 'visitor'; end if;
  v_email := pg_catalog.lower(coalesce(auth.jwt()->>'email',''));
  select is_admin into v_admin from public.teacher_allowlist where email=v_email;
  if v_admin is true then return 'admin'; end if;
  if v_admin is false then return 'teacher'; end if;
  return 'student';
end;
$$;

drop policy if exists bookings_self_admin_read on public.bookings;
create policy bookings_self_admin_read on public.bookings for select to authenticated
using (teacher_id = (select auth.uid()) or (select public.is_lab_admin()));
drop policy if exists requests_self_admin_read on public.student_requests;
create policy requests_self_admin_read on public.student_requests for select to authenticated
using (student_id = (select auth.uid()) or (select public.is_lab_admin()));

-- Vista disponibilità senza informazioni personali (utilizzabile anche prima dell'accesso).
create or replace function public.get_busy_slots(p_from timestamptz,p_to timestamptz)
returns table(resource_id integer,starts_at timestamptz,ends_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_from is null or p_to is null or p_from >= p_to or p_to-p_from>interval '35 days'
  then raise exception 'Intervallo di consultazione non valido'; end if;
  return query select a.resource_id,a.starts_at,a.ends_at
    from public.allocations a where a.starts_at < p_to and a.ends_at > p_from;
end;
$$;

-- Prenotazioni docenti: tutte le settimane devono essere disponibili, oppure rollback totale.
create or replace function public.create_teacher_booking(
  p_course text,p_title text,p_start timestamptz,p_end timestamptz,
  p_quantity integer,p_repeat integer default 1)
returns uuid[] language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := pg_catalog.lower(coalesce(auth.jwt()->>'email',''));
  v_ids integer[]; v_resource integer; v_id uuid; v_created uuid[] := '{}';
  v_start timestamptz; v_end timestamptz;
begin
  if auth.uid() is null or not exists(select 1 from public.teacher_allowlist where email=v_email)
  then raise exception 'Docente non autorizzato'; end if;
  if p_course is null or char_length(btrim(p_course)) not between 2 and 120
    or p_title is null or char_length(btrim(p_title)) not between 1 and 160
    or p_quantity not between 1 and 10 or p_repeat not between 1 and 8
    or p_start is null or p_end is null or p_start<now()
    or p_end<=p_start or p_end-p_start > interval '6 hours'
    or p_start>now()+interval '120 days'
  then raise exception 'Parametri di prenotazione non validi'; end if;

  perform pg_catalog.pg_advisory_xact_lock(8172301);
  for i in 0..p_repeat-1 loop
    v_start:=p_start+(i*interval '7 days'); v_end:=p_end+(i*interval '7 days');
    select array_agg(z.id) into v_ids from (
      select r.id from public.resources r
      where r.is_active and not exists (
        select 1 from public.allocations a where a.resource_id=r.id
          and tstzrange(a.starts_at,a.ends_at,'[)') && tstzrange(v_start,v_end,'[)')
      ) order by r.id limit p_quantity
    ) z;
    if coalesce(array_length(v_ids,1),0)<>p_quantity
    then raise exception 'Postazioni insufficienti per il %',v_start; end if;
    insert into public.bookings(teacher_id,teacher_email,course,title,starts_at,ends_at,quantity)
    values (auth.uid(),v_email,btrim(p_course),btrim(p_title),v_start,v_end,p_quantity)
    returning id into v_id;
    foreach v_resource in array v_ids loop
      insert into public.allocations(resource_id,source_type,source_id,starts_at,ends_at)
      values(v_resource,'teacher',v_id,v_start,v_end);
    end loop;
    v_created:=array_append(v_created,v_id);
  end loop;
  return v_created;
end;
$$;

create or replace function public.cancel_teacher_booking(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid;
begin
  if auth.uid() is null then raise exception 'Accesso richiesto'; end if;
  perform pg_catalog.pg_advisory_xact_lock(8172301);
  select teacher_id into v_owner from public.bookings where id=p_id and status='active' for update;
  if v_owner is null then raise exception 'Prenotazione non trovata'; end if;
  if v_owner<>auth.uid() and not public.is_lab_admin() then raise exception 'Non autorizzato'; end if;
  update public.bookings set status='cancelled' where id=p_id;
  delete from public.allocations where source_type='teacher' and source_id=p_id;
end;
$$;

create or replace function public.create_student_request(
  p_name text,p_activity text,p_notes text,p_start timestamptz,p_end timestamptz)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_email text:=pg_catalog.lower(coalesce(auth.jwt()->>'email',''));v_id uuid;
begin
  if auth.uid() is null or v_email='' then raise exception 'Email verificata necessaria'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 120
    or p_activity is null or char_length(btrim(p_activity)) not between 2 and 120
    or p_notes is null or char_length(btrim(p_notes)) not between 5 and 1200
    or p_start is null or p_end is null or p_start<now()
    or p_end<=p_start or p_end-p_start>interval '6 hours'
    or p_start>now()+interval '120 days'
  then raise exception 'Parametri della richiesta non validi'; end if;
  if (select count(*) from public.student_requests where student_id=auth.uid() and status='pending')>=5
  then raise exception 'Limite di cinque richieste pendenti'; end if;
  insert into public.student_requests(student_id,student_email,student_name,activity,notes,starts_at,ends_at)
  values(auth.uid(),v_email,btrim(p_name),btrim(p_activity),btrim(p_notes),p_start,p_end)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.decide_student_request(
  p_id uuid,p_approve boolean,p_note text default '')
returns void language plpgsql security definer set search_path = ''
as $$
declare v_req public.student_requests%rowtype;v_resource integer;
begin
  if not public.is_lab_admin() then raise exception 'Operazione riservata al responsabile'; end if;
  perform pg_catalog.pg_advisory_xact_lock(8172301);
  select * into v_req from public.student_requests where id=p_id for update;
  if v_req.id is null or v_req.status<>'pending' then raise exception 'Richiesta non più in attesa'; end if;
  if p_approve then
    if v_req.starts_at<now() then raise exception 'Richiesta scaduta: far indicare un nuovo orario'; end if;
    select r.id into v_resource from public.resources r where r.is_active and not exists (
       select 1 from public.allocations a where a.resource_id=r.id
       and tstzrange(a.starts_at,a.ends_at,'[)') && tstzrange(v_req.starts_at,v_req.ends_at,'[)')
    ) order by r.id limit 1;
    if v_resource is null then raise exception 'Postazioni non disponibili nella fascia richiesta'; end if;
    insert into public.allocations(resource_id,source_type,source_id,starts_at,ends_at)
    values(v_resource,'student',v_req.id,v_req.starts_at,v_req.ends_at);
    update public.student_requests set status='approved',resource_id=v_resource,admin_note=left(coalesce(p_note,''),500) where id=p_id;
  else
    update public.student_requests set status='rejected',admin_note=left(coalesce(p_note,''),500) where id=p_id;
  end if;
end;
$$;

create or replace function public.cancel_student_request(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_req public.student_requests%rowtype;
begin
  if auth.uid() is null then raise exception 'Accesso richiesto'; end if;
  perform pg_catalog.pg_advisory_xact_lock(8172301);
  select * into v_req from public.student_requests where id=p_id for update;
  if v_req.id is null or v_req.status not in ('pending','approved') then raise exception 'Richiesta non annullabile'; end if;
  if v_req.student_id<>auth.uid() and not public.is_lab_admin() then raise exception 'Non autorizzato'; end if;
  update public.student_requests set status='cancelled',resource_id=null where id=p_id;
  delete from public.allocations where source_type='student' and source_id=p_id;
end;
$$;

create or replace function public.set_resource_active(p_resource_id integer,p_active boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_lab_admin() then raise exception 'Operazione riservata al responsabile'; end if;
  if p_resource_id not between 1 and 10 or p_active is null then raise exception 'Parametro non valido'; end if;
  perform pg_catalog.pg_advisory_xact_lock(8172301);
  if not p_active and exists(select 1 from public.allocations where resource_id=p_resource_id and ends_at>now())
  then raise exception 'Postazione già prenotata: annullare prima le prenotazioni future'; end if;
  update public.resources set is_active=p_active where id=p_resource_id;
end;
$$;

-- Privilegi RPC: niente scritture dirette da client, niente privilegi sul ruolo anon.
revoke execute on function public.is_lab_admin() from public,anon,authenticated;
revoke execute on function public.my_lab_role() from public,anon,authenticated;
revoke execute on function public.get_busy_slots(timestamptz,timestamptz) from public,anon,authenticated;
revoke execute on function public.create_teacher_booking(text,text,timestamptz,timestamptz,integer,integer) from public,anon,authenticated;
revoke execute on function public.cancel_teacher_booking(uuid) from public,anon,authenticated;
revoke execute on function public.create_student_request(text,text,text,timestamptz,timestamptz) from public,anon,authenticated;
revoke execute on function public.decide_student_request(uuid,boolean,text) from public,anon,authenticated;
revoke execute on function public.cancel_student_request(uuid) from public,anon,authenticated;
revoke execute on function public.set_resource_active(integer,boolean) from public,anon,authenticated;
grant execute on function public.is_lab_admin(),public.my_lab_role() to authenticated;
grant execute on function public.get_busy_slots(timestamptz,timestamptz) to anon,authenticated;
grant execute on function public.create_teacher_booking(text,text,timestamptz,timestamptz,integer,integer),
  public.cancel_teacher_booking(uuid),public.create_student_request(text,text,text,timestamptz,timestamptz),
  public.decide_student_request(uuid,boolean,text),public.cancel_student_request(uuid),
  public.set_resource_active(integer,boolean) to authenticated;

-- PRIMA di rendere operativo il portale, aggiungere dal SQL Editor gli indirizzi autorizzati:
-- insert into public.teacher_allowlist(email,is_admin) values
--   ('responsabile@unipi.it',true),
--   ('docente1@unipi.it',false);
-- Questi sono SOLO esempi: usare indirizzi reali validati dal Dipartimento.


-- RF Portable Lab - Gestione docenti da portale (upgrade incrementale)
-- Eseguire UNA volta in Supabase > SQL Editor DOPO supabase/schema.sql.
-- Non cancella dati, prenotazioni o autorizzazioni gia presenti.
-- Il client pubblico non riceve mai permessi diretti di lettura/scrittura
-- sulla tabella teacher_allowlist: passa solo da RPC con controlli server-side.

create or replace function public.get_lab_teachers()
returns table(email text, is_admin boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_lab_admin() then
    raise exception 'Operazione riservata al responsabile' using errcode = '42501';
  end if;
  return query
    select t.email, t.is_admin from public.teacher_allowlist t
    order by t.is_admin desc, t.email;
end;
$$;

create or replace function public.upsert_lab_teacher(p_email text, p_is_admin boolean default false)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_email,'')));
  v_requester text := pg_catalog.lower(coalesce(auth.jwt()->>'email',''));
  v_current_admin boolean;
begin
  if auth.uid() is null or not public.is_lab_admin() then
    raise exception 'Operazione riservata al responsabile' using errcode = '42501';
  end if;
  if p_is_admin is null or pg_catalog.length(v_email) > 254
     or v_email !~ '^[a-z0-9._%+\-]+@unipi\.it$' then
    raise exception 'Inserire una email istituzionale @unipi.it valida';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(8172302);
  select t.is_admin into v_current_admin from public.teacher_allowlist t
  where t.email=v_email;
  -- Il responsabile non puo togliere il proprio ruolo per errore.
  if v_email = v_requester and v_current_admin is true and not p_is_admin then
    raise exception 'Non puoi toglierti da solo il ruolo di responsabile';
  end if;
  insert into public.teacher_allowlist(email,is_admin)
  values(v_email,p_is_admin)
  on conflict (email) do update set is_admin=excluded.is_admin;
end;
$$;

create or replace function public.remove_lab_teacher(p_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_email,'')));
  v_requester text := pg_catalog.lower(coalesce(auth.jwt()->>'email',''));
begin
  if auth.uid() is null or not public.is_lab_admin() then
    raise exception 'Operazione riservata al responsabile' using errcode = '42501';
  end if;
  if v_email = v_requester then
    raise exception 'Non puoi revocare la tua stessa autorizzazione';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(8172302);
  delete from public.teacher_allowlist where email=v_email;
  -- Le prenotazioni pregresse restano valide e non vengono cancellate.
end;
$$;

-- La policy RLS resta attiva e non si concede SELECT/INSERT/UPDATE/DELETE
-- direttamente dal browser sulla allowlist.
revoke execute on function public.get_lab_teachers() from public,anon,authenticated;
revoke execute on function public.upsert_lab_teacher(text,boolean) from public,anon,authenticated;
revoke execute on function public.remove_lab_teacher(text) from public,anon,authenticated;
grant execute on function public.get_lab_teachers(),
  public.upsert_lab_teacher(text,boolean),
  public.remove_lab_teacher(text) to authenticated;

