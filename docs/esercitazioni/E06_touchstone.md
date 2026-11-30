# E06 — Elaborazione dei dati con MATLAB e Python

**Durata indicativa:** 90 minuti · **Livello:** Base · **Categoria:** Analisi dati

> Scheda didattica RF Portable Lab. Verificare che gli accessori e la banda di lavoro siano compatibili con gli strumenti effettivamente presenti.

## Obiettivo

Creare una procedura riproducibile di post-processing per le misure del laboratorio.

## Richiami teorici

I file Touchstone memorizzano frequenze e parametri S complessi in rappresentazioni RI, MA o DB, con unità e impedenza di riferimento dichiarate nell’intestazione. Prima di analizzare i dati occorre controllare formato e unità.

## Materiale

- Computer con MATLAB o Python
- File Touchstone
- LiteVNA (facoltativo)

## Procedura sperimentale

1. Scaricare il dataset di esempio esplicitamente marcato come simulato.
2. Importare il file con lo script fornito in MATLAB o Python.
3. Tracciare |S11| e |S21| in dB quando disponibili.
4. Calcolare fase unwrap e ritardo di gruppo per un parametro a scelta.
5. Esportare un grafico e una tabella con risultati riproducibili.

## Elaborazione e relazione

Da consegnare: codice eseguibile, grafico del modulo/fase, breve descrizione della struttura del file di input e del trattamento della fase.

## Domande di discussione

- Quale convenzione è usata per l’impedenza di riferimento nel file?
- Perché l’unwrapping della fase va fatto prima di derivarla?

## File a corredo

- Script MATLAB: `matlab/plot_sparameters.m`
- Script Python: `python/plot_touchstone.py`
- Esempio .s2p: `datasets/filtro_demo_SIMULATO.s2p`

---

**Nota sulla sicurezza:** gli strumenti restano nel laboratorio dipartimentale. Non applicare potenze o tensioni esterne non compatibili con la strumentazione; usare correttamente i connettori RF.
**Dati di esempio:** i file con suffisso SIMULATO sono sintetici e non costituiscono misure sperimentali.
