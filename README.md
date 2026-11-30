# RF Portable Lab

Portale web pronto per GitHub Pages dedicato a **10 LiteVNA** disponibili esclusivamente presso il laboratorio dipartimentale.

## Funzioni presenti

- **Docenti autorizzati:** calendario condiviso, prenotazione diretta da 1 a 10 strumenti, ripetizioni settimanali (2/4/6/8), annullamento delle proprie lezioni.
- **Studenti:** modulo di richiesta individuale per uso in laboratorio fuori dalle lezioni; visualizzazione dello stato; annullamento della richiesta.
- **Responsabile:** approvazione/rifiuto delle richieste, cancellazione, gestione dello stato delle postazioni e **Gestione docenti** (aggiunta, promozione, revoca).
- **Didattica:** 6 esercitazioni, procedure Markdown, script MATLAB e Python, dataset Touchstone esplicitamente **SIMULATI**.
- **Demo autonoma:** funziona subito senza account, salvando soltanto nel `localStorage` del browser. NON crea prenotazioni reali.

## Come provare subito

1. Decomprimi lo ZIP.
2. Apri `index.html` con Chrome/Edge. Per ottenere lo stesso comportamento di un sito pubblicato puoi anche eseguire `python -m http.server 8000` nella cartella e aprire `http://localhost:8000`.
3. Nella pagina **Esplora demo**, cambia ruolo Docente, Studente o Responsabile.
4. Fai una prenotazione docente; fai una richiesta studente e approvala come Responsabile; verifica che il calendario tenga conto delle occupazioni.

**Nella demo le azioni sono locali al browser.** Per condividere prenotazioni tra più persone, attiva il backend descritto di seguito.

## Attivazione prenotazioni reali (Supabase)

### 1. Crea un progetto Supabase

Apri la dashboard Supabase, crea un progetto dedicato (meglio intestato all'ente), usa una password forte e configura le policy secondo le regole del Dipartimento. Non pubblicare credenziali riservate sul repository.

### 2. Crea le tabelle e le RPC

Nel **SQL Editor**, esegui una sola volta `supabase/schema.sql` su un progetto nuovo. Lo script crea i dieci strumenti, le prenotazioni, le richieste, gli slot effettivamente occupati, le policy RLS e le funzioni RPC atomiche.

**La sicurezza delle prenotazioni è verificata nel database** (allowlist per docenti, solo responsabili per approvazione, assenza di doppie assegnazioni per mezzo di un vincolo di esclusione), non nei soli controlli del browser.

### 3. Registra i docenti autorizzati

Nel SQL Editor, sostituisci gli esempi con indirizzi effettivamente autorizzati:

```sql
insert into public.teacher_allowlist(email,is_admin) values
 ('responsabile@unipi.it',true),
 ('docente1@unipi.it',false);
```

Sono indirizzi di esempio, **non sono stati aggiunti dal progetto**. Imposta almeno un responsabile (`is_admin=true`) prima di pubblicare la parte transazionale.

### 3bis. Aggiornamento database di un progetto gia inizializzato

Se hai **gia eseguito lo schema originale** in Supabase, non devi rieseguirlo: apri **SQL Editor** e lancia solo `supabase/teacher_management.sql`. E' una migrazione incrementale, non elimina dati o prenotazioni esistenti.

Questa migrazione aggiunge tre RPC: `get_lab_teachers`, `upsert_lab_teacher`, `remove_lab_teacher`. Sono accessibili esclusivamente a utenti autenticati e verificano *nel database* che l'utente sia un responsabile (`is_lab_admin`). Il browser non puo leggere o modificare direttamente `teacher_allowlist`.

Dopo l'accesso come responsabile, apri **Gestione laboratorio -> Gestione docenti**: puoi aggiungere colleghi con email `@unipi.it`, assegnare il ruolo docente/responsabile e revocare autorizzazioni. Non puoi revocare te stesso. La revoca non cancella le prenotazioni gia esistenti.

### 4. Imposta autenticazione tramite email

In Supabase Authentication, abilita **Email (OTP / magic link)**. Inserisci l'URL pubblico del portale in **URL Configuration > Site URL** e autorizza lo stesso URL nella lista dei redirect. Conferma che l'invio email funzioni e prevedi un provider SMTP adeguato se il numero di studenti è elevato. Valuta insieme al Dipartimento l'eventuale integrazione futura con autenticazione SSO istituzionale.

I docenti sono abilitati **soltanto** se l'email verificata coincide con un record della allowlist. Gli studenti verificano la loro email e possono presentare una richiesta; il responsabile decide.

### 5. Configura il client web

Modifica `assets/config.js`:

```js
window.RF_CONFIG = {
  supabaseUrl: 'https://ID-PROGETTO.supabase.co',
  supabasePublishableKey: 'CHIAVE_PUBBLICA_PUBLISHABLE_O_ANON',
  repositoryUrl: 'https://github.com/ACCOUNT/rf-portable-lab',
  labName: 'RF Portable Lab',
  organization: 'Laboratorio dipartimentale',
  timezone: 'Europe/Rome'
};
```

La chiave **publishable / anon** è progettata per i client web, ma SOLO con permessi RLS correttamente configurati. **Mai** usare chiavi `secret` o `service_role` nel browser, nel repository o in file pubblicati. Non salvare i nomi degli studenti o altre informazioni personali su GitHub.

## Pubblicazione su GitHub Pages

1. Crea un repository GitHub (es. `rf-portable-lab`) e carica il contenuto della cartella nella sua radice.
2. Esegui il commit sul branch `main`.
3. In **Settings > Pages**, scegli **GitHub Actions** come fonte.
4. Il workflow `.github/workflows/pages.yml` pubblicherà automaticamente il portale dopo ogni push.
5. Imposta l'URL finale in Supabase Authentication, come indicato sopra.

Le pagine sono statiche: **non richiedono un server Node/Python permanente**. Il database Supabase è un servizio separato.

**Attenzione:** il sito GitHub Pages è pubblico, anche quando il repository non lo è in alcuni piani. Il database e le policy consentono l'accesso ai dati nominativi soltanto ai soggetti autorizzati.

## Struttura

```
index.html                Portale e navigazione
assets/styles.css         Stili responsive
assets/app.js             Calendario, moduli, amministrazione, integrazione Supabase
assets/config.js          Configurazione pubblica del browser
content/exercises.js      Catalogo e contenuti esercitazioni
docs/esercitazioni/       Schede Markdown delle sei esercitazioni
matlab/                   Analisi Touchstone MATLAB
python/                   Analisi Touchstone Python
datasets/                 Dataset e grafici sintetici
supabase/schema.sql       Database, RLS e RPC (nuove installazioni)
supabase/teacher_management.sql  Migrazione per progetti gia inizializzati
.github/workflows/        Pubblicazione automatica GitHub Pages
```

## Restrizioni della prima versione

- **Fasce orarie standard:** lunedì–venerdì, 09:00–11:00, 11:00–13:00, 14:00–16:00, 16:00–18:00; modificabili in `assets/app.js` e dipendenti dagli orari effettivi di apertura.
- **Fuso orario:** le date inserite vengono interpretate nel fuso orario del browser; per l'utilizzo previsto in Italia configurare computer/browser su **Europe/Rome**. Prima di attivare prenotazioni durante i cambi di ora legale, implementare la conversione basata su timezone IANA per eventi ricorrenti. La demo e il sistema sono progettati per fasce diurne.
- **Ripetizioni:** sono create come prenotazioni separate, con controllo atomico all'atto del salvataggio; al momento si annulla una singola data per volta.
- **Studenti:** ogni richiesta riguarda un LiteVNA e richiede approvazione; non parte un'email automatica di notifica al responsabile. Egli consulta il pannello **Gestione** dopo l'accesso (il link admin appare nella pagina Account). Si può aggiungere una notifica email con Edge Function o servizio dell'Ateneo.
- **Dati:** si raccomanda di concordare con il Dipartimento la base giuridica, l'informativa privacy, la conservazione dei dati e l'integrazione con eventuali servizi SSO. Non pubblicare il portale per uso reale prima di questa verifica.
- **Scansione e limiti LiteVNA:** verificare manualmente la banda effettiva, gli standard di calibrazione e i limiti di ingresso del modello specifico. Le procedure sono generali, non sostituiscono il manuale del produttore.
- **Disponibilità dinamica:** il calendario è aggiornato al caricamento e alle operazioni; per un sito molto frequentato si può aggiungere polling/realtime. Ogni prenotazione vera è comunque validata sul database, anche se una schermata non fosse aggiornata.
- **Distribuzione software:** Python richiede `numpy` e `matplotlib`; lo script MATLAB legge Touchstone v1 RI/MA/DB senza RF Toolbox.

## Test consigliati prima della messa in servizio

1. Due docenti contemporaneamente provano a prenotare l'ultimo LiteVNA: una sola transazione deve riuscire.
2. Un email non in allowlist tenta di prenotare: il database deve rifiutare.
3. Uno studente prova a leggere richieste altrui: la policy RLS deve impedirlo.
4. Il responsabile approva una richiesta, la postazione scompare dalla disponibilità.
5. Annullando la richiesta o la prenotazione, la postazione torna disponibile.
6. Se 10 LiteVNA sono già occupati, ogni ulteriore prenotazione nella fascia deve fallire.
7. La gestione manutenzione deve impedire di disattivare un LiteVNA con allocazioni future.

## Stato

Prima consegna funzionale **demo locale + backend pronto per configurazione**, non ancora pubblicata su un repository o connessa a un database reale. Nessun account, email o risorsa esterna è stato creato automaticamente.
