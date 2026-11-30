# E04 — Fase e ritardo di gruppo nei cavi

**Durata indicativa:** 120 minuti · **Livello:** Intermedio · **Categoria:** Linee di trasmissione

> Scheda didattica RF Portable Lab. Verificare che gli accessori e la banda di lavoro siano compatibili con gli strumenti effettivamente presenti.

## Obiettivo

Collegare la variazione della fase alla propagazione su una linea di trasmissione.

## Richiami teorici

Per un tratto di cavo ben adattato la fase di S21 varia approssimativamente come φ(f)=−2πfτ+φ0. Il ritardo di gruppo si ricava da τg=−(1/2π)dφ/df dopo unwrapping della fase. La velocità di propagazione stimata è vp=L/τ.

## Materiale

- LiteVNA
- Due cavi coassiali di lunghezza nota
- Kit SOLT

## Procedura sperimentale

1. Calibrare a due porte senza includere il cavo sotto test nel riferimento.
2. Misurare S21 del primo cavo e salvare il file .s2p.
3. Ripetere per un cavo di lunghezza diversa.
4. Eseguire unwrapping della fase, calcolare la derivata numerica e il ritardo.
5. Confrontare il ritardo misurato con il dato nominale di fattore di velocità del cavo.

## Elaborazione e relazione

Formula: τg = −1/(2π) · d(arg S21)/df. Da consegnare: fase unwrap, ritardo medio, confronto con il fattore di velocità nominale.

## Domande di discussione

- Perché occorre eliminare i salti di fase di 360°?
- Quando la derivata numerica della fase è instabile?

## File a corredo

- Script Python: `python/plot_touchstone.py`
- Script MATLAB: `matlab/plot_sparameters.m`

---

**Nota sulla sicurezza:** gli strumenti restano nel laboratorio dipartimentale. Non applicare potenze o tensioni esterne non compatibili con la strumentazione; usare correttamente i connettori RF.
**Dati di esempio:** i file con suffisso SIMULATO sono sintetici e non costituiscono misure sperimentali.
