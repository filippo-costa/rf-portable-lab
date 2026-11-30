# E05 — Risonanza e adattamento di antenne

**Durata indicativa:** 120 minuti · **Livello:** Intermedio · **Categoria:** Antenne

> Scheda didattica RF Portable Lab. Verificare che gli accessori e la banda di lavoro siano compatibili con gli strumenti effettivamente presenti.

## Obiettivo

Identificare risonanza, banda adattata e sensibilità della misura alle condizioni ambientali.

## Richiami teorici

La misura di S11 caratterizza l’adattamento alla porta dell’antenna, ma da sola non misura guadagno, rendimento né diagramma di radiazione. Vicinanza di oggetti e posizione del cavo possono modificare la risposta.

## Materiale

- LiteVNA
- Antenna RF compatibile
- Cavo SMA
- Kit SOL

## Procedura sperimentale

1. Definire banda di interesse e piano di calibrazione.
2. Misurare S11 con l’antenna lontana da oggetti metallici e dal corpo.
3. Individuare frequenza del minimo di |S11| e intervallo con return loss migliore di 10 dB, se presente.
4. Ripetere spostando intenzionalmente l’antenna o il cavo e confrontare.
5. Documentare geometria e condizioni ambientali insieme ai risultati.

## Elaborazione e relazione

Da consegnare: grafico S11, frequenza di risonanza, banda con return loss oltre 10 dB (se esistente) e documentazione delle condizioni ambientali.

## Domande di discussione

- Perché il minimo di S11 non coincide necessariamente con il massimo rendimento?
- In che modo la presenza di una mano altera la misura?

## File a corredo

- Dataset simulato .s1p: `datasets/antenna_demo_SIMULATO.s1p`
- Script MATLAB: `matlab/plot_sparameters.m`
- Script Python: `python/plot_touchstone.py`

---

**Nota sulla sicurezza:** gli strumenti restano nel laboratorio dipartimentale. Non applicare potenze o tensioni esterne non compatibili con la strumentazione; usare correttamente i connettori RF.
**Dati di esempio:** i file con suffisso SIMULATO sono sintetici e non costituiscono misure sperimentali.
