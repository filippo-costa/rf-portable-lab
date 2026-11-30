# E01 — Calibrazione del LiteVNA

**Durata indicativa:** 90 minuti · **Livello:** Base · **Categoria:** Fondamenti

> Scheda didattica RF Portable Lab. Verificare che gli accessori e la banda di lavoro siano compatibili con gli strumenti effettivamente presenti.

## Obiettivo

Comprendere il ruolo della calibrazione e imparare a verificare la qualità del riferimento di misura.

## Richiami teorici

Il VNA misura rapporti complessi tra onde incidenti e riflesse/trasmesse. Cavi, adattatori e connettori introducono errori sistematici: una corretta calibrazione porta il piano di riferimento ai connettori desiderati. Per misure a una porta si utilizzano generalmente standard Open, Short e Load; a due porte si aggiunge una connessione Through secondo le procedure supportate dal dispositivo.

## Materiale

- LiteVNA
- Kit di calibrazione compatibile
- Cavi SMA
- Carico 50 Ω

## Procedura sperimentale

1. Ispezionare e pulire connettori e cavi, senza applicare coppie eccessive.
2. Impostare intervallo di frequenza, punti di scansione e parametri S desiderati.
3. Eseguire la calibrazione seguendo il firmware/software disponibile, collegando correttamente ciascuno standard.
4. Misurare un carico da 50 Ω e verificare che |S11| sia piccolo nel range scelto.
5. Collegare un cavo o un dispositivo noto e valutare l’effetto dell’eventuale spostamento del piano di riferimento.
6. Salvare impostazioni e misura in formato Touchstone quando disponibile.

## Elaborazione e relazione

Da consegnare: impostazioni dello sweep, grafico S11 del carico adattato e breve commento sull’efficacia della calibrazione.

## Domande di discussione

- Perché calibrare nuovamente dopo avere cambiato i cavi?
- Quali errori introduce uno standard di calibrazione non adatto alla banda?

## File a corredo

- Script MATLAB: `matlab/plot_sparameters.m`
- Script di analisi Python: `python/plot_touchstone.py`

---

**Nota sulla sicurezza:** gli strumenti restano nel laboratorio dipartimentale. Non applicare potenze o tensioni esterne non compatibili con la strumentazione; usare correttamente i connettori RF.
**Dati di esempio:** i file con suffisso SIMULATO sono sintetici e non costituiscono misure sperimentali.
