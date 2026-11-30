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
