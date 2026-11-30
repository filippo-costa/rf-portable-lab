# E03 — Caratterizzazione di filtri RF

**Durata indicativa:** 120 minuti · **Livello:** Intermedio · **Categoria:** Parametri S

> Scheda didattica RF Portable Lab. Verificare che gli accessori e la banda di lavoro siano compatibili con gli strumenti effettivamente presenti.

## Obiettivo

Confrontare una risposta di filtro misurata con specifiche e comportamento atteso.

## Richiami teorici

Per una rete a due porte adattata a 50 Ω, S21 rappresenta la trasmissione complessa. Il modulo in dB è 20 log10|S21|. Per un filtro passa-banda le frequenze a −3 dB sono definite rispetto al massimo di trasmissione della banda considerata.

## Materiale

- LiteVNA
- Filtro RF compatibile
- Due cavi SMA
- Kit SOLT

## Procedura sperimentale

1. Controllare la frequenza e la potenza ammesse dal filtro.
2. Eseguire una calibrazione a due porte al piano dei cavi di test.
3. Misurare S11 e S21 nella banda passante e nelle bande attenuate.
4. Esportare un file .s2p, determinare frequenza centrale e larghezza di banda a −3 dB.
5. Confrontare la perdita di inserzione con la specifica del componente.

## Elaborazione e relazione

Da consegnare: grafici S11/S21, perdita di inserzione in banda, frequenze di taglio a −3 dB e larghezza di banda.

## Domande di discussione

- Qual è la differenza tra perdita di inserzione e return loss?
- In che modo una calibrazione incompleta altera la stima di S21?

## File a corredo

- Dataset simulato .s2p: `datasets/filtro_demo_SIMULATO.s2p`
- Script Python: `python/plot_touchstone.py`
- Script MATLAB: `matlab/plot_sparameters.m`

---

**Nota sulla sicurezza:** gli strumenti restano nel laboratorio dipartimentale. Non applicare potenze o tensioni esterne non compatibili con la strumentazione; usare correttamente i connettori RF.
**Dati di esempio:** i file con suffisso SIMULATO sono sintetici e non costituiscono misure sperimentali.
