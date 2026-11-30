/* RF Portable Lab: applicazione statica GitHub Pages + backend Supabase opzionale. */
(() => {
  'use strict';
  const CFG = window.RF_CONFIG || {};
  const EXERCISES = window.RF_EXERCISES || [];
  const slots = [{start:'09:00',end:'11:00'},{start:'11:00',end:'13:00'}, {start:'14:00',end:'16:00'}, {start:'16:00',end:'18:00'}];
  const today = new Date();
  today.setHours(0,0,0,0);
  const monday = (d) => { const a = new Date(d); a.setHours(0,0,0,0); a.setDate(a.getDate() - ((a.getDay()+6)%7)); return a; };
  const dayPlus = (d,n) => { const a=new Date(d); a.setDate(a.getDate()+n); return a; };
  const dateId = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const humanDay = (d,opt) => new Intl.DateTimeFormat('it-IT',opt||{weekday:'short',day:'numeric',month:'short'}).format(d);
  const humanTime = s => new Intl.DateTimeFormat('it-IT',{dateStyle:'medium',timeStyle:'short'}).format(new Date(s));
  const localISO = (date,hhmm) => new Date(`${date}T${hhmm}:00`).toISOString();
  const uid = () => (window.crypto?.randomUUID?.() || `demo-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const configured = Boolean(CFG.supabaseUrl && CFG.supabasePublishableKey);
  // Il dominio va verificato esattamente; studenti.unipi.it NON e' un dominio docente.
  const normalizedEmail = email => String(email||'').trim().toLowerCase();
  const isTeacherEmail = email => /^[a-z0-9._%+\-]+@(unipi\.it|ing\.unipi\.it)$/.test(normalizedEmail(email));
  const expectedTeacherCode = email => {
    if (!isTeacherEmail(email)) return null;
    const user = normalizedEmail(email).split('@')[0];
    if (!user.includes('.')) return null;
    const surname = user.split('.').pop();
    if (!/^[a-z][a-z-]*[a-z]$/.test(surname)) return null;
    return surname[0].toUpperCase()+surname.slice(1,-1)+surname.slice(-1).toUpperCase();
  };
  const state = {mode:configured?'live':'demo',role:'visitor',demoRole:localStorage.getItem('rf_demo_role')||'teacher',week:monday(today),selected:null,filter:'Tutte',resources:[],busy:[],bookings:[],requests:[],teachers:[],teacherError:null,session:null,user:null,client:null,working:false};
  const app = document.getElementById('app');
  const currencyStatus = status => ({pending:'In attesa',approved:'Approvata',rejected:'Respinta',cancelled:'Annullata',active:'Confermata'})[status]||status;
  const statusClass = status => ({pending:'amber',approved:'green',rejected:'red',cancelled:'',active:'green'})[status]||'';
  const modeNotice = () => state.mode==='demo' ? '<div class="alert"> <strong>Modalità dimostrativa:</strong> prenotazioni e richieste restano soltanto in questo browser. Per usarle realmente, collega Supabase secondo il README.</div>' : '';
  const icon = (c,cls='') => `<span class="icon-tile ${cls}" aria-hidden="true">${c}</span>`;
  const repo = CFG.repositoryUrl?.replace(/\/$/,'');
  function notice(msg,type='success') { const el=document.getElementById('notice'); el.textContent=msg;el.className=`notice ${type}`;el.hidden=false;clearTimeout(notice.timer);notice.timer=setTimeout(()=>{el.hidden=true;},5200); }
  function validFuture(start,end) { return Number.isFinite(new Date(start).valueOf()) && new Date(start)>new Date() && new Date(end)>new Date(start); }
  const heroArt = `<svg viewBox="0 0 310 280" role="img" aria-label="Onde elettromagnetiche e percorso di misura"><defs><linearGradient id="artline"><stop stop-color="#1ac8b5"/><stop offset="1" stop-color="#8adcf6"/></linearGradient></defs><g stroke="#6e91b3" opacity=".15">${Array.from({length:10},(_,i)=>`<path d="M0 ${22+i*26}H310"/>`).join('')}${Array.from({length:11},(_,i)=>`<path d="M${10+i*29} 0V280"/>`).join('')}</g><circle cx="156" cy="141" r="100" stroke="#2e7893" fill="none" opacity=".65"/><circle cx="156" cy="141" r="73" stroke="#2e7893" fill="none" opacity=".65"/><circle cx="156" cy="141" r="47" stroke="#2e7893" fill="none" opacity=".65"/><path d="M3 149C28 149 29 99 53 99s25 100 50 100 26-128 52-128 25 139 51 139 25-97 51-97 28 36 50 36" stroke="url(#artline)" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="156" cy="141" r="10" fill="#56e4d1"/><circle cx="156" cy="141" r="21" stroke="#57ded1" stroke-width="1.7" fill="none"/></svg>`;
  function demoSeed() {
    try {
      if (localStorage.getItem('rf_demo_data')) return JSON.parse(localStorage.getItem('rf_demo_data'));
      const m = monday(today); const mk = (delta,s,e,qty,course) => { const d=dateId(dayPlus(m,delta));return {id:uid(),teacher_email:'docente@esempio.it',course,title:'Esercitazione guidata',starts_at:localISO(d,s),ends_at:localISO(d,e),quantity:qty,status:'active',resources:Array.from({length:qty},(_,i)=>i+1)}; };
      const data={resources:Array.from({length:10},(_,i)=>({id:i+1,code:`RF-${String(i+1).padStart(2,'0')}`,is_active:true})),bookings:[mk(0,'09:00','11:00',6,'Fondamenti di RF'),mk(1,'14:00','16:00',8,'Laboratorio di misure'),mk(3,'11:00','13:00',4,'Sistemi wireless')],requests:[]};
      localStorage.setItem('rf_demo_data',JSON.stringify(data));return data;
    } catch { return {resources:Array.from({length:10},(_,i)=>({id:i+1,code:`RF-${i+1}`,is_active:true})),bookings:[],requests:[]}; }
  }
  function saveDemo() { localStorage.setItem('rf_demo_data',JSON.stringify({resources:state.resources,bookings:state.bookings,requests:state.requests})); }
  function demoTeacherInit() {
    try {const saved=JSON.parse(localStorage.getItem('rf_demo_teachers')||'null');
      state.teachers=Array.isArray(saved)?saved:[{email:'responsabile@unipi.it',is_admin:true},{email:'docente.esempio@unipi.it',is_admin:false}];
    } catch { state.teachers=[{email:'responsabile@unipi.it',is_admin:true}]; }
  }
  function saveDemoTeachers() {localStorage.setItem('rf_demo_teachers',JSON.stringify(state.teachers));} 
  function rebuildBusy() {
    state.busy=[];
    state.bookings.filter(b=>b.status==='active').forEach(b=>b.resources?.forEach(resource_id=>state.busy.push({resource_id,starts_at:b.starts_at,ends_at:b.ends_at})));
    state.requests.filter(r=>r.status==='approved').forEach(r=>state.busy.push({resource_id:r.resource_id,starts_at:r.starts_at,ends_at:r.ends_at}));
  }
  async function loadData() {
    if(state.mode==='demo') { const d=demoSeed();state.resources=d.resources;state.bookings=d.bookings;state.requests=d.requests;demoTeacherInit();state.teacherError=null;rebuildBusy();return; }
    const cli=state.client;
    const [res,busy]=await Promise.all([
      cli.from('resources').select('id,code,is_active').order('id'),
      cli.rpc('get_busy_slots',{p_from:dayPlus(state.week,-7).toISOString(),p_to:dayPlus(state.week,21).toISOString()})
    ]);
    if(res.error) throw res.error;
    if(busy.error) throw busy.error;
    state.resources=res.data||[];state.busy=busy.data||[];
    if(state.user) {
      const [b,r]=await Promise.all([
        cli.from('bookings').select('id,teacher_id,course,title,teacher_email,starts_at,ends_at,quantity,status').order('starts_at',{ascending:false}).limit(150),
        cli.from('student_requests').select('id,student_id,student_name,student_email,activity,notes,starts_at,ends_at,status,resource_id,admin_note').order('created_at',{ascending:false}).limit(150)
      ]);
      if(b.error) throw b.error;
      if(r.error) throw r.error;
      state.bookings=b.data||[];state.requests=r.data||[];
    } else {state.bookings=[];state.requests=[];}
    if(state.role==='admin') {
      const {data,error}=await cli.rpc('get_lab_teachers');
      state.teachers=error?[]:(data||[]);
      state.teacherError=error? 'Gestione docenti non attivata: esegui supabase/teacher_management.sql nello SQL Editor. Dettaglio: '+error.message:null;
    } else {state.teachers=[];state.teacherError=null;}
  }
  async function connect() {
    if(state.mode==='demo') {state.role=state.demoRole;await loadData();return;}
    if(!window.supabase?.createClient){notice('Impossibile caricare la libreria Supabase: controllare la connessione internet.','error');state.mode='demo';state.role=state.demoRole;await loadData();return;}
    state.client=window.supabase.createClient(CFG.supabaseUrl,CFG.supabasePublishableKey);
    const {data,error}=await state.client.auth.getSession();if(error)throw error;
    state.session=data.session;state.user=data.session?.user||null;
    if(state.user) {const r=await state.client.rpc('my_lab_role');if(r.error) throw r.error;state.role=r.data||'student';} else state.role='visitor';
    await loadData();
    state.client.auth.onAuthStateChange((_event,_session)=>{setTimeout(async()=>{try{state.session=_session;state.user=_session?.user||null;if(state.user){const r=await state.client.rpc('my_lab_role');state.role=r.data||'student';}else state.role='visitor';await loadData();render();}catch(e){notice(e.message||'Errore autenticazione','error');}},0);});
  }
  function availability(start,end) {
    if(!start||!end) return {total:state.resources.filter(x=>x.is_active).length,free:0,resource_ids:[]};
    const ts=new Date(start).getTime(),te=new Date(end).getTime();
    const busyIds=new Set(state.busy.filter(x=> new Date(x.starts_at).getTime()<te && new Date(x.ends_at).getTime()>ts).map(x=>Number(x.resource_id)));
    const ids=state.resources.filter(x=>x.is_active&&!busyIds.has(x.id)).map(x=>x.id);
    return {total:state.resources.filter(x=>x.is_active).length,free:ids.length,resource_ids:ids};
  }
  function slotOpts(selected) {return slots.map(s=>`<option value="${s.start}" ${selected===s.start?'selected':''}>${s.start} – ${s.end}</option>`).join('');}
  const getSelected = () => {
    if(state.selected) return state.selected;
    for(let i=0;i<14;i++) {
      const d=dayPlus(today,i);
      if(d.getDay()===0||d.getDay()===6) continue;
      for(const s of slots) {
        if(new Date(`${dateId(d)}T${s.start}:00`).getTime()>Date.now()+5*60*1000)
          return {date:dateId(d),start:s.start,end:s.end};
      }
    }
    return {date:dateId(dayPlus(today,1)),start:'09:00',end:'11:00'};
  };
  function pageHead(label,title,desc,right='') {return `<div class="page-head"><div><div class="eyebrow">${label}</div><h1>${title}</h1><p>${desc}</p></div>${right}</div>`;}
  function home() {
    const n=state.resources.filter(x=>x.is_active).length;
    return `<section class="hero"><div class="hero-content"><div class="eyebrow">Misurare · Comprendere · Sperimentare</div><h1>Il laboratorio RF,<br>sempre a portata di mano.</h1><p>Prenota le postazioni LiteVNA, organizza le lezioni e scopri esercitazioni, script e dati per imparare a misurare alle radiofrequenze.</p><div class="hero-btns"><a class="btn btn-light" href="#calendar">Consulta il calendario →</a><a class="btn btn-ghost" href="#exercises">Esplora le esercitazioni</a></div></div><div class="hero-art">${heroArt}</div></section>
    <div class="metrics"><div class="metric"><small>Strumenti</small><strong>10</strong><span class="hint">LiteVNA</span></div><div class="metric"><small>Postazioni attive</small><strong>${n}</strong><span class="hint">Su 10 disponibili</span></div><div class="metric"><small>Esercitazioni</small><strong>${EXERCISES.length}</strong><span class="hint">Con materiale dedicato</span></div><div class="metric"><small>Tipologie di accesso</small><strong>02</strong><span class="hint">Docenti / studenti</span></div></div>
    <section class="section"><div class="section-heading"><div><div class="eyebrow">Inizia qui</div><h2>Scegli il tuo percorso</h2><p>Un portale, due modalità di accesso e una biblioteca comune.</p></div></div>
    <div class="grid grid-3"><a class="card feature-card" href="#teacher">${icon('▦','blue')}<h3>Area docenti</h3><p>Prenota subito da 1 a 10 postazioni, riserva sessioni di esercitazione e gestisci le tue lezioni.</p><span class="card-link">Gestisci le prenotazioni →</span></a><a class="card feature-card" href="#student">${icon('◎')}<h3>Area studenti</h3><p>Richiedi l'uso individuale di un LiteVNA in Dipartimento al di fuori delle lezioni programmate.</p><span class="card-link">Invia una richiesta →</span></a><a class="card feature-card" href="#exercises">${icon('⌁','purple')}<h3>Esercitazioni</h3><p>Procedure guidate, teoria, script MATLAB/Python e dati Touchstone per l'analisi.</p><span class="card-link">Apri il catalogo →</span></a></div></section>
    <section class="section"><div class="section-heading"><div><div class="eyebrow">Percorso didattico</div><h2>Dalla calibrazione ai parametri S</h2></div><a class="btn btn-outline btn-sm" href="#exercises">Tutte le esercitazioni →</a></div><div class="grid grid-3">${EXERCISES.slice(0,3).map(exCard).join('')}</div></section>`;
  }
  function calCell(d,s) {
    const date=dateId(d),start=localISO(date,s.start),end=localISO(date,s.end),a=availability(start,end),qty=a.free,chosen=state.selected?.date===date&&state.selected?.start===s.start;
    const cls=qty===0?'full':qty<=3?'low':'';
    const past=new Date(start)<new Date();
    return `<button type="button" class="cal-cell ${cls} ${chosen?'selected':''}" data-action="select-slot" data-date="${date}" data-start="${s.start}" ${past?'aria-label="Fascia oraria trascorsa"':''}><span class="cal-number">${qty}<small style="font-size:12px;color:#8591a2">/${a.total}</small></span><span class="cal-detail">${qty===0?'Postazioni occupate':`${qty} postazioni libere`}${past?' · trascorsa':''}</span><div class="cal-bar"><span class="cal-fill" style="width:${a.total?Math.round((a.total-qty)/a.total*100):100}%"></span></div></button>`;
  }
  function calendar() {
    const dates=Array.from({length:5},(_,i)=>dayPlus(state.week,i));const active=state.selected;
    const selectedUI=active?`<div class="callout"><div><h3>Fascia selezionata: ${humanDay(new Date(active.date+'T12:00:00'))}, ${active.start}–${active.end}</h3><p>Seleziona il percorso per proseguire con la prenotazione o la richiesta.</p></div><div class="action-row"><a href="#teacher" class="btn btn-secondary btn-sm">Prenota come docente</a><a href="#student" class="btn btn-outline btn-sm">Richiesta studente</a></div></div>`:`<div class="callout blue"><div><h3>Seleziona una fascia dal calendario</h3><p>Le disponibilità sono condivise dai docenti e dalle richieste studenti già approvate.</p></div></div>`;
    return `${pageHead('Pianificazione','Calendario del laboratorio','Consulta la disponibilità dei dieci LiteVNA. I docenti prenotano direttamente; gli studenti inviano una richiesta da approvare.')}${modeNotice()}
    <div class="toolbar"><div class="toolbar-left"><button class="btn btn-outline btn-sm" data-action="week-prev" aria-label="Settimana precedente">←</button><button class="btn btn-outline btn-sm" data-action="week-current">Questa settimana</button><button class="btn btn-outline btn-sm" data-action="week-next" aria-label="Settimana successiva">→</button><strong>${humanDay(dates[0],{day:'numeric',month:'long'})} – ${humanDay(dayPlus(state.week,4),{day:'numeric',month:'long',year:'numeric'})}</strong></div><div class="legend"><span><i></i> Disponibile</span><span><i class="low"></i> Quasi completo</span><span><i class="full"></i> Completo</span></div></div>
    <div class="calendar"><div class="cal-grid"><div class="cal-head">ORARIO</div>${dates.map(d=>`<div class="cal-head">${humanDay(d,{weekday:'long'})}<strong>${humanDay(d,{day:'2-digit',month:'2-digit'})}</strong></div>`).join('')}${slots.map(s=>`<div class="cal-time">${s.start}<br>– ${s.end}</div>${dates.map(d=>calCell(d,s)).join('')}`).join('')}</div></div>${selectedUI}
    <div class="section grid grid-2"><div class="card"><h3>Per i docenti</h3><p>Le prenotazioni sono immediatamente confermate, salvo indisponibilità. È possibile prenotare più strumenti e ripetere una sessione per più settimane.</p><a class="btn btn-secondary btn-sm" href="#teacher">Area docenti →</a></div><div class="card"><h3>Per gli studenti</h3><p>La richiesta individuale non riserva automaticamente uno strumento: il responsabile la valuterà in base agli impegni didattici.</p><a class="btn btn-outline btn-sm" href="#student">Richiedi una sessione →</a></div></div>`;
  }
  function roleGate(role) {
    if (state.mode==='demo') {
      if (role==='admin' && state.role!=='admin')
        return '<div class="alert">Per utilizzare il pannello, seleziona il profilo Responsabile da <a href="#account"><u>Esplora demo</u></a>.</div>';
      return '';
    }
    if (role!=='admin') return ''; // Prenotazioni/richieste pubbliche senza login.
    if (!state.user) return '<div class="alert info"><strong>Accesso riservato al responsabile.</strong> <a href="#account"><u>Vai all’accesso →</u></a></div>';
    if (state.role!=='admin') return '<div class="alert">Area riservata al responsabile del laboratorio.</div>';
    return '';
  }
  function bookingTable() {
    const b=state.bookings.filter(x=>x.status==='active').slice().sort((x,y)=>new Date(x.starts_at)-new Date(y.starts_at));
    if(!b.length) return `<div class="empty"><div class="icon">▦</div><h3>Nessuna prenotazione attiva</h3><p>Le prenotazioni confermate appariranno qui.</p></div>`;
    return `<div class="table-wrap"><table><thead><tr><th>Lezione</th><th>Data e ora</th><th>LiteVNA</th><th>Stato</th><th></th></tr></thead><tbody>${b.map(x=>`<tr><td><strong>${esc(x.course)}</strong><br><span class="tiny muted">${esc(x.title)}</span></td><td>${humanTime(x.starts_at)}</td><td><strong>${x.quantity}</strong> / 10</td><td><span class="pill green">Confermata</span></td><td>${(state.mode==='demo'||state.role==='admin'||state.user?.id===x.teacher_id)?`<button data-action="cancel-booking" data-id="${esc(x.id)}" class="btn btn-red btn-sm">Annulla</button>`:''}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function teacher() {
    const d=getSelected();
    const may=state.mode==='live'||['teacher','admin'].includes(state.role);
    return `${pageHead('Prenotazione docenti','Programma una lezione','Prenotazione diretta senza login per indirizzi @unipi.it e @ing.unipi.it. La conferma è immediata quando gli strumenti sono liberi.')}${modeNotice()}
    <div class="grid grid-2 booking-layout"><div class="card form-card"><h3>Nuova prenotazione</h3>
      <p>Inserisci la tua email universitaria e il codice docente, poi scegli la lezione. Per studenti ed esterni utilizza <a href="#student"><u>Richiesta studente</u></a>.</p>
      <form id="teacher-form" class="form-section"><div class="form-grid">
      <div class="field"><label for="teacher-email">Email docente *</label><input id="teacher-email" name="email" type="email" autocomplete="email" maxlength="254" placeholder="nome.cognome@unipi.it" required ${!may?'disabled':''}></div>
      <div class="field"><label for="teacher-code">Codice docente *</label><input id="teacher-code" name="code" type="text" autocomplete="off" maxlength="60" placeholder="Es. RossI" required ${!may?'disabled':''}><span class="tiny muted">Cognome dopo l'ultimo punto dell'email, con prima e ultima lettera maiuscole.</span></div>
      <div class="field"><label for="teacher-course">Insegnamento *</label><input id="teacher-course" name="course" maxlength="120" placeholder="Es. Campi elettromagnetici" required ${!may?'disabled':''}></div>
      <div class="field"><label for="teacher-title">Attività</label><input id="teacher-title" name="title" maxlength="160" placeholder="Es. Misura filtri RF" ${!may?'disabled':''}></div>
      <div class="field"><label for="teacher-date">Data *</label><input id="teacher-date" name="date" type="date" min="${dateId(today)}" value="${esc(d.date)}" required ${!may?'disabled':''}></div>
      <div class="field"><label for="teacher-slot">Fascia oraria *</label><select id="teacher-slot" name="slot" ${!may?'disabled':''}>${slotOpts(d.start)}</select></div>
      <div class="field"><label for="teacher-quantity">Numero di LiteVNA (1–10) *</label><input id="teacher-quantity" name="quantity" type="number" min="1" max="10" value="1" required ${!may?'disabled':''}></div>
      <div class="field"><label for="teacher-repeat">Ripeti la lezione</label><select name="repeat" ${!may?'disabled':''}><option value="1">Solo questa data</option><option value="2">Ogni settimana · 2 volte</option><option value="4">Ogni settimana · 4 volte</option><option value="6">Ogni settimana · 6 volte</option><option value="8">Ogni settimana · 8 volte</option></select></div>
      </div><div class="form-actions" style="margin-top:24px"><button type="submit" class="btn btn-secondary" ${!may?'disabled':''}>Conferma prenotazione →</button><a href="#calendar" class="btn btn-outline">Controlla il calendario</a></div></form>
    </div><aside class="card"><h3>Come funziona</h3><ul class="list-clean">
      <li>✓ Nessun login o email di verifica richiesti per la prenotazione.</li>
      <li>✓ Sono ammessi solo i domini docenti indicati.</li>
      <li>✓ La disponibilità viene verificata sul database, anche per le ripetizioni.</li>
      <li>✓ Per annullare una prenotazione pubblica, rivolgersi al responsabile.</li>
    </ul><p class="tiny muted" style="margin-top:16px">Il codice basato sul cognome non è una prova di identità: il responsabile può controllare e annullare prenotazioni sospette.</p></aside></div>
    ${(state.mode==='demo'||state.role==='admin')?`<section class="section"><div class="section-heading"><div><h2>Prenotazioni del laboratorio</h2></div></div>${bookingTable()}</section>`:'<section class="section"><div class="callout blue"><div><h3>Prenotazioni condivise</h3><p>Le postazioni riservate risultano subito occupate nel calendario pubblico. I dati personali delle prenotazioni non sono pubblici.</p></div><a class="btn btn-outline btn-sm" href="#calendar">Apri calendario →</a></div></section>'}`;
  }
  function reqTable() {
    const arr=state.requests.slice(); if(!arr.length) return `<div class="empty"><div class="icon">◎</div><h3>Nessuna richiesta</h3><p>Le richieste inviate e il relativo stato appariranno qui.</p></div>`;
    return `<div class="table-wrap"><table><thead><tr><th>Attività</th><th>Orario richiesto</th><th>Stato</th><th>Note</th><th></th></tr></thead><tbody>${arr.map(r=>`<tr><td><strong>${esc(r.activity)}</strong><br><span class="tiny muted">${esc(r.student_name)}</span></td><td>${humanTime(r.starts_at)}</td><td><span class="pill ${statusClass(r.status)}">${currencyStatus(r.status)}</span></td><td class="tiny">${esc(r.admin_note||'—')}</td><td>${['pending','approved'].includes(r.status)&&(state.mode==='demo'||state.role==='admin'||state.user?.id===r.student_id)?`<button class="btn btn-red btn-sm" data-action="cancel-request" data-id="${esc(r.id)}">Annulla</button>`:''}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function student() {
    const d=getSelected();
    return `${pageHead('Accesso individuale','Richiedi un LiteVNA','Modulo senza login per studenti @studenti.unipi.it e altri indirizzi non-docente. Le richieste devono essere approvate dal responsabile.')}${modeNotice()}
    <div class="grid grid-2 booking-layout"><div class="card form-card"><h3>Nuova richiesta</h3><p>La richiesta non occupa strumenti fino all'approvazione.</p>
      <form id="student-form"><div class="form-grid">
      <div class="field"><label for="student-name">Nome e cognome *</label><input id="student-name" name="name" maxlength="120" placeholder="Nome dello studente" required></div>
      <div class="field"><label for="student-email">Email studente / esterno *</label><input id="student-email" name="email" type="email" maxlength="254" autocomplete="email" placeholder="nome@studenti.unipi.it" required></div>
      <div class="field"><label for="student-activity">Motivo della richiesta *</label><select id="student-activity" name="activity"><option>Esercitazione individuale</option><option>Attività di tesi</option><option>Progetto didattico</option><option>Altra attività RF</option></select></div>
      <div class="field"><label for="student-date">Data preferita *</label><input id="student-date" name="date" type="date" min="${dateId(today)}" value="${esc(d.date)}" required></div>
      <div class="field"><label for="student-slot">Orario *</label><select id="student-slot" name="slot">${slotOpts(d.start)}</select></div></div>
      <div class="field" style="margin-top:19px"><label for="student-notes">Quale misura vuoi svolgere? *</label><textarea id="student-notes" name="notes" maxlength="1200" placeholder="Descrivi brevemente le misure e gli eventuali accessori necessari" required></textarea></div>
      <div class="form-actions" style="margin-top:24px"><button class="btn btn-secondary" type="submit">Invia richiesta →</button><span class="tiny muted">1 LiteVNA per richiesta · approvazione necessaria</span></div></form>
    </div><aside class="card"><h3>Uso individuale in Dipartimento</h3><ul class="list-clean"><li>① Indica email, fascia e descrizione delle misure.</li><li>② Attendi la valutazione del responsabile.</li><li>③ L'approvazione riserva un LiteVNA nel calendario.</li><li>④ L'utilizzo è consentito solo in Dipartimento.</li></ul><p class="tiny muted">Il modulo non invia automaticamente email di risposta. Per verificare l'esito contatta il responsabile del laboratorio.</p></aside></div>
    ${(state.mode==='demo'||state.role==='admin')?`<section class="section"><div class="section-heading"><div><h2>Stato delle richieste</h2></div></div>${reqTable()}</section>`:''}`;
  }
  function exCard(x) {return `<a class="card exercise-card" href="#exercise/${x.id}"><span class="index">${esc(x.id)} · ${esc(x.category.toUpperCase())}</span><h3>${esc(x.title)}</h3><p>${esc(x.summary)}</p><div class="tag-row"><span class="tag">${x.minutes} min</span><span class="tag">${esc(x.level)}</span></div><span class="card-link">Apri esercitazione →</span></a>`;}
  function exercises() {const cats=['Tutte',...new Set(EXERCISES.map(x=>x.category))];const arr=state.filter==='Tutte'?EXERCISES:EXERCISES.filter(x=>x.category===state.filter);
    return `${pageHead('Didattica','Esercitazioni RF','Sei percorsi operativi, con teoria, istruzioni, dati e codice di elaborazione. Tutte le schede possono essere scaricate dal repository.')}
      <div class="toolbar"><div class="segmented" style="flex-wrap:wrap">${cats.map(c=>`<button class="${c===state.filter?'selected':''}" data-action="filter" data-filter="${esc(c)}">${esc(c)}</button>`).join('')}</div><span class="tiny muted">${arr.length} esercitazioni</span></div><div class="grid grid-3">${arr.map(exCard).join('')}</div>
      <div class="callout blue"><div><h3>Hai già acquisito dei dati?</h3><p>Scarica gli script MATLAB e Python per elaborare file .s1p e .s2p, generare grafici e verificare i risultati.</p></div><a class="btn btn-secondary btn-sm" href="#library">Apri la libreria →</a></div>`;
  }
  function exercise(exid) {
    const x=EXERCISES.find(e=>e.id===exid);if(!x)return `<div class="empty"><h3>Esercitazione non trovata</h3><a href="#exercises" class="btn">Torna al catalogo</a></div>`;
    return `<div class="eyebrow"><a href="#exercises">← Tutte le esercitazioni</a></div>${pageHead(`${x.id} · ${esc(x.category)}`,esc(x.title),esc(x.summary))}
      <div class="ex-detail"><div><div class="card ex-section"><h2>Obiettivo</h2><p>${esc(x.objective)}</p><h2>Richiami teorici</h2><p>${esc(x.theory)}</p></div><div class="card ex-section"><h2>Procedura sperimentale</h2><ol>${x.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></div><div class="card ex-section"><h2>Domande e discussione</h2><ol>${x.questions.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></div><div class="callout blue"><div><h3>Pronto a misurare?</h3><p>Il docente può prenotare gli strumenti per una lezione; gli studenti possono richiedere una sessione individuale.</p></div><a class="btn btn-secondary btn-sm" href="#calendar">Vai al calendario</a></div></div>
      <aside class="card ex-sidebar"><div class="tag-row"><span class="pill green">${esc(x.level)}</span><span class="pill">${x.minutes} min</span></div><h3>Materiale necessario</h3><ul class="list-clean">${x.equipment.map(e=>`<li>${esc(e)}</li>`).join('')}</ul><h3 style="margin-top:25px">Documenti e download</h3><div class="download-list">${x.files.map(([name,path])=>`<a class="download-item" href="${path}" target="_blank" rel="noopener" download>↧ <span>${esc(name)}</span></a>`).join('')}</div><p class="tiny muted" style="margin-top:15px">I dataset di esempio sono simulati, non misure reali.</p></aside></div>`;
  }
  function resources() {
    return `${pageHead('Strumentazione','10 LiteVNA, un laboratorio condiviso','Le postazioni rimangono in Dipartimento e possono essere utilizzate soltanto nelle fasce autorizzate.')}
      <div class="metrics"><div class="metric"><small>LiteVNA totali</small><strong>10</strong></div><div class="metric"><small>Operativi</small><strong>${state.resources.filter(x=>x.is_active).length}</strong></div><div class="metric"><small>Non disponibili</small><strong>${state.resources.filter(x=>!x.is_active).length}</strong></div><div class="metric"><small>Durata sessione</small><strong>2 h</strong></div></div>
      <div class="section-heading section"><div><h2>Inventario delle postazioni</h2><p>Gli strumenti sono identificati con un codice RF-01 … RF-10.</p></div></div><div class="table-wrap"><table><thead><tr><th>Identificativo</th><th>Strumento</th><th>Ubicazione</th><th>Stato</th></tr></thead><tbody>${state.resources.map(x=>`<tr><td class="resource-code">${esc(x.code)}</td><td>LiteVNA</td><td>Laboratorio dipartimentale</td><td><span class="status-dot ${x.is_active?'':'off'}"></span>${x.is_active?'Operativo':'Non disponibile'}</td></tr>`).join('')}</tbody></table></div>
      <div class="callout amber"><div><h3>Prima di iniziare una misura</h3><p>Verifica la corretta calibrazione e lo stato dei connettori. Evita sollecitazioni sui cavi SMA e non applicare segnali esterni che possano danneggiare lo strumento.</p></div><a class="btn btn-outline btn-sm" href="#exercise/E01">Guida alla calibrazione →</a></div>`;
  }
  function library() {
    const gh=repo ? `<a class="btn btn-secondary" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">Repository GitHub ↗</a>` : `<span class="pill amber">Repository non ancora pubblicato</span>`;
    return `${pageHead('Risorse open source','Software e documentazione','Le esercitazioni e gli script sono organizzati per argomento, con esempi riproducibili di analisi dei parametri S.')}
      <div class="card" style="margin-bottom:20px"><div class="section-heading"><div><h2>Repository del laboratorio</h2><p>Il codice e la documentazione possono essere gestiti in GitHub e pubblicati con GitHub Pages.</p></div>${gh}</div><div class="code-path">rf-portable-lab/ · docs/ · matlab/ · python/ · datasets/ · supabase/</div></div>
      <div class="grid grid-3"><div class="card"><div class="icon-tile">⌘</div><h3 style="margin-top:16px">Script Python</h3><p>Importazione di Touchstone .s1p/.s2p, modulo, fase, ritardo di gruppo e grafici.</p><a class="btn btn-outline btn-sm" href="python/plot_touchstone.py" download>Scarica .py ↓</a></div><div class="card"><div class="icon-tile blue">ƒ</div><h3 style="margin-top:16px">Script MATLAB</h3><p>Post-processing equivalente in MATLAB, senza dipendenze extra se i file sono in formato RI.</p><a class="btn btn-outline btn-sm" href="matlab/plot_sparameters.m" download>Scarica .m ↓</a></div><div class="card"><div class="icon-tile purple">▤</div><h3 style="margin-top:16px">Dataset di esempio</h3><p>File Touchstone sintetici per esercitazioni e verifica degli script (non misure reali).</p><div class="action-row"><a class="btn btn-outline btn-sm" href="datasets/filtro_demo_SIMULATO.s2p" download>Filtro .s2p ↓</a><a class="btn btn-outline btn-sm" href="datasets/antenna_demo_SIMULATO.s1p" download>Antenna .s1p ↓</a></div></div></div>
      <section class="section"><h2>Procedure didattiche</h2><div class="table-wrap"><table><thead><tr><th>Codice</th><th>Documento</th><th>Materiale</th></tr></thead><tbody>${EXERCISES.map(x=>`<tr><td class="resource-code">${x.id}</td><td><a style="color:#0a8e83;font-weight:800" href="#exercise/${x.id}">${esc(x.title)}</a></td><td><a href="${x.files[0][1]}" download>Scarica la scheda ↓</a></td></tr>`).join('')}</tbody></table></div></section>`;
  }
  function teacherManagement() {
    if(state.teacherError) return `<section class="section" id="teacher-management"><h2>Gestione accessi autenticati</h2><div class="alert">${esc(state.teacherError)}</div></section>`;
    const teachers=state.teachers.slice().sort((a,b)=>Number(b.is_admin)-Number(a.is_admin)||a.email.localeCompare(b.email));
    const rows=teachers.map(t=>{
      const self=t.email===(state.mode==='demo'?'responsabile@unipi.it':String(state.user?.email||'').toLowerCase());
      const locked=self && t.is_admin;
      return `<tr><td><strong>${esc(t.email)}</strong>${locked?' <span class="tiny muted">(tu)</span>':''}</td>
        <td><span class="pill ${t.is_admin?'blue':'green'}">${t.is_admin?'Responsabile':'Docente'}</span></td>
        <td><div class="action-row"><button type="button" class="btn btn-outline btn-sm" data-action="change-teacher-role" data-email="${esc(t.email)}" data-admin="${t.is_admin?'false':'true'}" ${locked?'disabled title="Non puoi modificare il tuo stesso ruolo"':''}>${t.is_admin?'Rendi docente':'Nomina responsabile'}</button>
        <button type="button" class="btn btn-red btn-sm" data-action="remove-teacher" data-email="${esc(t.email)}" ${locked?'disabled title="Non puoi revocare te stesso"':''}>Revoca</button></div></td></tr>`;
    }).join('');
    return `<section class="section" id="teacher-management">
      <div class="section-heading"><div><h2>Gestione accessi autenticati</h2><p>Gestisci gli account autenticati. Le prenotazioni pubbliche dei docenti non dipendono da questo elenco.</p></div><span class="pill blue">${teachers.length} autorizzati</span></div>
      <div class="grid grid-2 admin-teacher-layout"><div class="card"><h3>Aggiungi o aggiorna account</h3>
        <form id="admin-teacher-form"><div class="field"><label for="teacher-admin-email">Email istituzionale *</label><input id="teacher-admin-email" name="email" type="email" placeholder="nome.cognome@unipi.it" autocomplete="off" maxlength="254" required></div>
        <div class="field" style="margin-top:16px"><label for="teacher-admin-role">Ruolo</label><select id="teacher-admin-role" name="role"><option value="teacher">Docente — account storico</option><option value="admin">Responsabile — può amministrare</option></select></div>
        <button type="submit" class="btn btn-secondary" style="margin-top:18px">Salva account →</button></form></div>
        <div class="card"><h3>Permessi e sicurezza</h3><ul class="list-clean"><li>✓ Tutti gli indirizzi docente ammessi prenotano dal modulo pubblico, indipendentemente da questa lista.</li><li>✓ I responsabili possono gestire colleghi, richieste e strumenti.</li><li>✓ La revoca rimuove l'accesso autenticato, ma NON impedisce prenotazioni tramite il modulo pubblico.</li><li>✓ Non è possibile revocare il proprio ruolo di responsabile.</li></ul></div></div>
      <div class="table-wrap" style="margin-top:20px"><table><thead><tr><th>Indirizzo</th><th>Ruolo</th><th>Azioni</th></tr></thead><tbody>${rows||'<tr><td colspan="3">Nessun docente autorizzato.</td></tr>'}</tbody></table></div>
      ${state.mode==='demo'?'<p class="tiny muted" style="margin-top:10px">Modalità demo: le modifiche sono salvate solo nel tuo browser.</p>':''}
    </section>`;
  }
  function admin() {
    const may=state.role==='admin';const pending=state.requests.filter(x=>x.status==='pending');
    return `${pageHead('Responsabile','Gestione laboratorio','Gestisci gli accessi autenticati, approva le richieste e controlla le prenotazioni.')}${modeNotice()}${roleGate('admin')}${may?`
      <div class="metrics"><div class="metric"><small>Richieste da valutare</small><strong>${pending.length}</strong></div><div class="metric"><small>Richieste approvate</small><strong>${state.requests.filter(x=>x.status==='approved').length}</strong></div><div class="metric"><small>Prenotazioni docenti</small><strong>${state.bookings.filter(x=>x.status==='active').length}</strong></div><div class="metric"><small>Postazioni operative</small><strong>${state.resources.filter(x=>x.is_active).length}</strong></div></div>${teacherManagement()}
      <section class="section"><h2>Richieste in attesa di approvazione</h2>${pending.length?`<div class="table-wrap"><table><thead><tr><th>Studente</th><th>Data</th><th>Attività / note</th><th>Azioni</th></tr></thead><tbody>${pending.map(x=>`<tr><td><strong>${esc(x.student_name)}</strong><br><span class="tiny muted">${esc(x.student_email)}</span></td><td>${humanTime(x.starts_at)}</td><td><strong>${esc(x.activity)}</strong><br><span class="tiny">${esc(x.notes)}</span></td><td><div class="action-row"><button class="btn btn-sm" data-action="approve-request" data-id="${esc(x.id)}">Approva</button><button class="btn btn-red btn-sm" data-action="reject-request" data-id="${esc(x.id)}">Rifiuta</button></div></td></tr>`).join('')}</tbody></table></div>`:`<div class="empty"><h3>Nessuna richiesta da approvare</h3><p>Le nuove richieste appariranno automaticamente qui quando aggiorni la pagina.</p></div>`}</section>
      <section class="section"><h2>Stato postazioni</h2><div class="grid grid-4">${state.resources.map(x=>`<div class="card" style="padding:16px"><strong>${esc(x.code)}</strong><div class="tiny muted" style="margin:8px 0">${x.is_active?'Operativo':'In manutenzione'}</div><button class="btn btn-sm ${x.is_active?'btn-outline':'btn-secondary'}" data-action="toggle-resource" data-id="${x.id}">${x.is_active?'Disattiva':'Riattiva'}</button></div>`).join('')}</div></section><section class="section"><h2>Calendario prenotazioni</h2>${bookingTable()}</section>`:''}`;
  }
  function account() {
    if(state.mode==='demo')return `${pageHead('Esplora','Modalità dimostrativa','Puoi provare l’intero flusso senza account: i dati vengono salvati solo nel tuo browser.')}
      <div class="card auth-box"><h3>Simula un ruolo</h3><p>Scegli il profilo da usare per esplorare calendario, prenotazioni e approvazioni.</p><div class="role-cards">${[['teacher','Docente','Prenota le lezioni'],['student','Studente','Invia richieste'],['admin','Responsabile','Approva le richieste']].map(([value,label,sub])=>`<button class="role-card ${state.demoRole===value?'active':''}" data-action="demo-role" data-role="${value}"><strong>${label}</strong><small>${sub}</small></button>`).join('')}</div><p class="tiny muted">Nessun dato viene condiviso con altri utenti. La demo non è una piattaforma di prenotazione reale.</p><div class="action-row"><a class="btn btn-secondary btn-sm" href="${state.role==='admin'?'#admin':state.role==='teacher'?'#teacher':'#student'}">Apri area ${state.role==='admin'?'Responsabile':state.role==='teacher'?'Docenti':'Studenti'} →</a><button class="btn btn-outline btn-sm" data-action="reset-demo">Reimposta dati demo</button></div></div>
      <div class="callout blue"><div><h3>Vuoi attivare il portale reale?</h3><p>Inserisci URL e chiave pubblica Supabase in <code>assets/config.js</code>, applica <code>supabase/schema.sql</code> e aggiungi i docenti autorizzati. Segui il README.</p></div></div>`;
    if(state.user)return `${pageHead('Account','Accesso effettuato','Le prenotazioni sono associate al tuo indirizzo verificato.')}
      <div class="card auth-box"><h3>${esc(state.user.email)}</h3><p>Ruolo riconosciuto: <strong>${state.role==='admin'?'Responsabile':state.role==='teacher'?'Docente autorizzato':'Utente / studente'}</strong></p><div class="action-row"><a class="btn btn-secondary" href="${state.role==='admin'?'#admin':state.role==='teacher'?'#teacher':'#student'}">Apri la tua area →</a><button class="btn btn-outline" data-action="logout">Esci</button></div></div>`;
    return `${pageHead('Amministrazione','Accesso responsabile','Il login serve soltanto per approvare le richieste e amministrare il laboratorio. Docenti e studenti utilizzano i moduli pubblici senza accesso.')}
      <div class="card auth-box"><h3>Accesso responsabile tramite email</h3><p>Riceverai un collegamento personale di accesso. Controlla la casella e torna su questo sito.</p><form id="login-form"><div class="field"><label for="login-email">Indirizzo email</label><input name="email" id="login-email" type="email" autocomplete="email" placeholder="nome@unipi.it" required maxlength="254"></div><button class="btn btn-secondary" style="margin-top:20px" type="submit">Invia link di accesso →</button></form></div>`;
  }
  function activeRoute() {return (location.hash.replace(/^#/,'').split('/')[0]||'home');}
  function render() {
    const part=location.hash.replace(/^#/,'').split('/'); const route=part[0]||'home';
    const views={home,calendar,teacher,student,exercises,resources,library,admin,account};
    app.className='container page';
    try {app.innerHTML=(route==='exercise'?exercise(part[1]):(views[route]||home)());}
    catch(e){app.innerHTML=`<div class="empty"><h3>Impossibile visualizzare la pagina</h3><p>${esc(e.message)}</p><a href="#home">Torna alla home</a></div>`;}
    document.querySelectorAll('[data-nav]').forEach(x=>x.classList.toggle('active',x.dataset.nav===route||(route==='exercise'&&x.dataset.nav==='exercises')));
    document.getElementById('mode-indicator').textContent=state.mode==='demo'?'DEMO':'ONLINE';
    document.getElementById('mode-indicator').classList.toggle('live',state.mode==='live');
    document.getElementById('account-link').textContent=state.mode==='demo'?'Esplora demo':state.user?'Account':'Accesso responsabile';
    document.getElementById('footer-mode').textContent=state.mode==='demo'?'Demo locale · nessuna prenotazione reale':'Sistema di prenotazione connesso';
  }
  async function refresh() {await loadData();render();}
  const busyKey = (start,end,arr) => {
    const t0=new Date(start),t1=new Date(end);
    const occupied=new Set(arr.filter(x=>new Date(x.starts_at)<t1&&new Date(x.ends_at)>t0).map(x=>x.resource_id));
    return state.resources.filter(r=>r.is_active&&!occupied.has(r.id)).map(r=>r.id);
  };
  async function teacherBooking(f) {
    if(state.mode==='demo') {
      if(!['teacher','admin'].includes(state.role))throw new Error('Seleziona il ruolo Docente nella demo.');
      let pool=state.busy.map(x=>({...x}));
      const rows=[];
      for(let i=0;i<f.repeat;i++) {
        const day=dayPlus(new Date(f.date+'T12:00:00'),7*i),date=dateId(day);
        const a=localISO(date,f.start),b=localISO(date,f.end);
        if(!validFuture(a,b))throw new Error('La prenotazione deve essere nel futuro.');
        const free=busyKey(a,b,pool);
        if(free.length<f.quantity)throw new Error(`Postazioni insufficienti per ${humanDay(day)}: libere ${free.length}. Nessuna prenotazione creata.`);
        const ids=free.slice(0,f.quantity);
        rows.push({id:uid(),teacher_id:'demo-teacher',teacher_email:'docente@esempio.it',course:f.course,title:f.title||'Esercitazione RF',starts_at:a,ends_at:b,quantity:f.quantity,status:'active',resources:ids});
        ids.forEach(resource_id=>pool.push({resource_id,starts_at:a,ends_at:b}));
      }
      state.bookings.push(...rows);saveDemo();rebuildBusy();return;
    }
    const start=localISO(f.date,f.start),end=localISO(f.date,f.end);
    const {error}=await state.client.rpc('submit_public_teacher_booking',{
      p_email:f.email,p_code:f.code,p_course:f.course,p_title:f.title||'Esercitazione RF',
      p_start:start,p_end:end,p_quantity:f.quantity,p_repeat:f.repeat
    });
    if(error)throw error;
  }
  async function studentRequest(f) {
    const starts_at=localISO(f.date,f.start),ends_at=localISO(f.date,f.end);
    if(!validFuture(starts_at,ends_at))throw new Error('La richiesta deve riferirsi a una fascia futura.');
    if(state.mode==='demo') {
      state.requests.unshift({id:uid(),student_id:'demo-student',student_name:f.name,student_email:f.email,activity:f.activity,notes:f.notes,starts_at,ends_at,status:'pending',resource_id:null,admin_note:null,created_at:new Date().toISOString()});saveDemo();return;
    }
    const {error}=await state.client.rpc('submit_public_student_request',{
      p_email:f.email,p_name:f.name,p_activity:f.activity,p_notes:f.notes,
      p_start:starts_at,p_end:ends_at
    });if(error)throw error;
  }
  async function decideRequest(id,decision) {
    if(state.mode==='demo') {
      const r=state.requests.find(x=>x.id===id);if(!r||r.status!=='pending')throw new Error('Richiesta non più in attesa.');
      if(decision==='approved') {const free=busyKey(r.starts_at,r.ends_at,state.busy);if(!free.length)throw new Error('Nessuna postazione disponibile nella fascia richiesta.');r.resource_id=free[0];}
      r.status=decision; r.admin_note=decision==='approved'?'Approvata dal responsabile (demo)':'Richiesta respinta (demo)';saveDemo();rebuildBusy();return;
    }
    const {error}=await state.client.rpc('decide_student_request',{p_id:id,p_approve:decision==='approved',p_note:decision==='approved'?'Richiesta approvata':'Richiesta non approvata'});if(error)throw error;
  }
  async function cancelBooking(id) {
    if(state.mode==='demo'){const b=state.bookings.find(x=>x.id===id);if(!b)throw new Error('Prenotazione non trovata.');b.status='cancelled';saveDemo();rebuildBusy();return;}
    const {error}=await state.client.rpc('cancel_teacher_booking',{p_id:id});if(error)throw error;
  }
  async function cancelRequest(id) {
    if(state.mode==='demo'){const r=state.requests.find(x=>x.id===id);if(!r)throw new Error('Richiesta non trovata.');r.status='cancelled';r.resource_id=null;saveDemo();rebuildBusy();return;}
    const {error}=await state.client.rpc('cancel_student_request',{p_id:id});if(error)throw error;
  }
  async function toggleResource(id) {
    const res=state.resources.find(x=>x.id===id);if(!res)return;
    if(state.mode==='demo') {
      if(res.is_active && state.busy.some(b=>b.resource_id===id&&new Date(b.ends_at)>new Date()))throw new Error('Questa postazione ha prenotazioni future: annullale prima di disattivarla.');
      res.is_active=!res.is_active;saveDemo();return;
    }
    const {error}=await state.client.rpc('set_resource_active',{p_resource_id:id,p_active:!res.is_active});if(error)throw error;
  }
  async function setTeacher(email,is_admin) {
    if(state.role!=='admin') throw new Error('Solo il responsabile può modificare i docenti.');
    const normalized=String(email||'').trim().toLowerCase();
    if(!/^[a-z0-9._%+\-]+@unipi\.it$/.test(normalized)) throw new Error('Inserire un indirizzo istituzionale @unipi.it valido.');
    if(state.mode==='demo') {
      const self=state.teachers.find(t=>t.email===normalized);
      if(normalized==='responsabile@unipi.it' && self?.is_admin && !is_admin)throw new Error('Non puoi toglierti da solo il ruolo di responsabile.');
      if(self)self.is_admin=is_admin;else state.teachers.push({email:normalized,is_admin});
      saveDemoTeachers();return;
    }
    const {error}=await state.client.rpc('upsert_lab_teacher',{p_email:normalized,p_is_admin:is_admin});
    if(error)throw error;
  }
  async function removeTeacher(email) {
    if(state.role!=='admin') throw new Error('Solo il responsabile può revocare un docente.');
    if(state.mode==='demo') {
      if(email==='responsabile@unipi.it')throw new Error('Non puoi revocare la tua stessa autorizzazione.');
      state.teachers=state.teachers.filter(t=>t.email!==email);
      saveDemoTeachers();return;
    }
    const {error}=await state.client.rpc('remove_lab_teacher',{p_email:email});
    if(error)throw error;
  }
  async function act(e) {
    const b=e.target.closest('[data-action]');if(!b||state.working)return;
    const action=b.dataset.action;
    if(['week-prev','week-next','week-current'].includes(action)) {
      state.week=action==='week-current'?monday(today):dayPlus(state.week,action==='week-next'?7:-7);
      try{await refresh();}catch(err){notice(err.message,'error');}
      return;
    }
    if(action==='select-slot') {state.selected={date:b.dataset.date,start:b.dataset.start,end:slots.find(x=>x.start===b.dataset.start).end};render();return;}
    if(action==='filter') {state.filter=b.dataset.filter;render();return;}
    if(action==='demo-role') {state.demoRole=b.dataset.role;state.role=state.demoRole;localStorage.setItem('rf_demo_role',state.demoRole);render();notice('Profilo demo selezionato.');return;}
    if(action==='reset-demo') {if(!confirm('Reimpostare le prenotazioni e le richieste della demo?'))return;localStorage.removeItem('rf_demo_data');localStorage.removeItem('rf_demo_teachers');await refresh();notice('Dati dimostrativi ripristinati.');return;}
    if(action==='logout') {state.working=true;try{const {error}=await state.client.auth.signOut();if(error)throw error;state.user=null;state.role='visitor';location.hash='#home';await refresh();notice('Disconnessione effettuata.');}catch(err){notice(err.message,'error');}finally{state.working=false;}return;}
    if(['change-teacher-role','remove-teacher'].includes(action)) {
      if(state.role!=='admin')return;
      const email=b.dataset.email;
      const toAdmin=b.dataset.admin==='true';
      if(!confirm(action==='remove-teacher'?`Revocare l'autorizzazione di ${email}? Le prenotazioni esistenti resteranno valide.`:`Cambiare il ruolo di ${email} in ${toAdmin?'Responsabile':'Docente'}?`))return;
      state.working=true;
      try {
        if(action==='remove-teacher')await removeTeacher(email);
        else await setTeacher(email,toAdmin);
        await refresh();notice('Elenco autorizzazioni aggiornato.');
      } catch(err) {notice(err.message||'Operazione non riuscita','error');}
      finally{state.working=false;}
      return;
    }
    if(['approve-request','reject-request','cancel-request','cancel-booking','toggle-resource'].includes(action)) {
      const id=b.dataset.id; const confirmText={ 'approve-request':'Approvare la richiesta dello studente?', 'reject-request':'Rifiutare la richiesta dello studente?', 'cancel-request':'Annullare questa richiesta?', 'cancel-booking':'Annullare questa prenotazione?', 'toggle-resource':'Modificare lo stato della postazione?' }[action];
      if(!confirm(confirmText))return;
      state.working=true;
      try {
        if(action==='approve-request')await decideRequest(id,'approved');
        if(action==='reject-request')await decideRequest(id,'rejected');
        if(action==='cancel-request')await cancelRequest(id);
        if(action==='cancel-booking')await cancelBooking(id);
        if(action==='toggle-resource')await toggleResource(Number(id));
        await refresh();notice('Operazione completata.');
      } catch(err) {notice(err.message||'Operazione non riuscita','error');}finally{state.working=false;}
    }
  }
  async function submit(e) {
    const id=e.target.id;if(!['teacher-form','student-form','login-form','admin-teacher-form'].includes(id))return;
    e.preventDefault();if(state.working)return;
    const d=Object.fromEntries(new FormData(e.target).entries());state.working=true;
    const submitBtn=e.target.querySelector('button[type=submit]');if(submitBtn)submitBtn.disabled=true;
    try {
      if(id==='admin-teacher-form') {
        if(state.role!=='admin')throw new Error('Operazione riservata ai responsabili.');
        const email=String(d.email||'').trim().toLowerCase();
        const isAdmin=d.role==='admin';
        if(!confirm(`Autorizzare ${email} come ${isAdmin?'Responsabile':'Docente'}?`))return;
        await setTeacher(email,isAdmin);
        notice('Autorizzazione salvata.');await refresh();return;
      }
      if(id==='login-form') {
        const email=String(d.email||'').trim();
        if(!email.includes('@'))throw new Error('Inserire un indirizzo email valido.');
        const {error}=await state.client.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;
        notice('Ti abbiamo inviato un link di accesso. Controlla la casella email.');return;
      }
      const s=slots.find(x=>x.start===d.slot);
      if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(d.date))throw new Error('Seleziona una data e una fascia valide.');
      const payload={date:d.date,start:s.start,end:s.end};
      if(!validFuture(localISO(payload.date,payload.start),localISO(payload.date,payload.end)))throw new Error('Scegli una fascia non ancora iniziata.');
      if(id==='teacher-form') {
        const email=normalizedEmail(d.email);
        if(!isTeacherEmail(email))throw new Error('Per prenotare come docente serve una email @unipi.it o @ing.unipi.it. Gli altri indirizzi devono usare Richiesta studente.');
        const code=String(d.code||'').trim();
        if(!expectedTeacherCode(email)||code!==expectedTeacherCode(email))throw new Error('Codice docente non valido. Usa il cognome dopo l’ultimo punto, con prima e ultima lettera maiuscole.');
        const q=Number(d.quantity),rep=Number(d.repeat);
        if(!Number.isInteger(q)||q<1||q>10||![1,2,4,6,8].includes(rep))throw new Error('Numero di strumenti o ripetizioni non valido.');
        await teacherBooking({...payload,email,code,course:String(d.course||'').trim(),title:String(d.title||'').trim(),quantity:q,repeat:rep});
        notice(`Prenotazione confermata${rep>1?` per ${rep} sessioni`:''}.`);await refresh();return;
      }
      if(id==='student-form'){
        const email=normalizedEmail(d.email);
        if(!/^[a-z0-9._%+\-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))throw new Error('Inserire una email valida.');
        if(isTeacherEmail(email))throw new Error('Gli indirizzi docenti devono usare il modulo Prenotazione docenti.');
        if(!String(d.name||'').trim()||!String(d.notes||'').trim())throw new Error('Compila nome e descrizione della misura.');
        await studentRequest({...payload,email,name:String(d.name).trim(),activity:String(d.activity),notes:String(d.notes).trim()});
        notice('Richiesta inviata: in attesa di approvazione.');await refresh();return;
      }
    }catch(err){notice(err.message||'Impossibile completare l’operazione.','error');}
    finally{state.working=false;if(submitBtn&&document.contains(submitBtn))submitBtn.disabled=false;}
  }
  async function init() {
    document.getElementById('mobile-menu').addEventListener('click',()=>{const el=document.getElementById('mobile-nav');el.hidden=!el.hidden;document.getElementById('mobile-menu').setAttribute('aria-expanded',String(!el.hidden));});
    document.getElementById('mobile-nav').addEventListener('click',e=>{if(e.target.closest('a')){document.getElementById('mobile-nav').hidden=true;document.getElementById('mobile-menu').setAttribute('aria-expanded','false');}});
    document.addEventListener('click',e=>{void act(e);});
    document.addEventListener('submit',e=>{void submit(e);});
    window.addEventListener('hashchange',()=>{render();window.scrollTo({top:0,behavior:'instant'});});
    try{await connect();}catch(err){app.innerHTML=`<div class="empty"><h3>Errore di connessione</h3><p>${esc(err.message||'Backend non disponibile')}</p><p>Verifica i parametri del database in assets/config.js o apri la versione dimostrativa disattivando temporaneamente il backend.</p></div>`;return;}
    render();
  }
  init();
})();
