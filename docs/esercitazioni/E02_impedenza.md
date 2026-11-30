# E02 — Impedenza, S₁₁ e carta di Smith

**Durata indicativa:** 120 minuti · **Livello:** Base · **Categoria:** Parametri S

> Scheda didattica RF Portable Lab. Verificare che gli accessori e la banda di lavoro siano compatibili con gli strumenti effettivamente presenti.

## Obiettivo

Ricavare l’impedenza complessa da S11 e interpretarne la posizione sulla carta di Smith.

## Richiami teorici

Con impedenza di riferimento Z0=50 Ω, il coefficiente di riflessione vale Γ=(ZL−Z0)/(ZL+Z0). Invertendo: ZL=Z0(1+Γ)/(1−Γ). Il return loss è −20 log10|Γ| e il VSWR è (1+|Γ|)/(1−|Γ|), valido per |Γ| inferiore a 1.

## Materiale

- LiteVNA
- Kit SOL
- Carichi 25/50/100 Ω (se disponibili)
- Campioni RLC

## Procedura sperimentale

1. Calibrare la porta di riflessione nella banda selezionata.
2. Misurare S11 di un carico nominale da 50 Ω, poi degli altri carichi disponibili.
3. Esportare i dati complessi in Touchstone.
4. Calcolare ZL da Γ e rappresentare modulo, fase e carta di Smith.
5. Confrontare risultati e modello nominale considerando parassiti e tolleranze.

## Elaborazione e relazione

Formule: Γ = (ZL − Z0)/(ZL + Z0); ZL = Z0(1+Γ)/(1−Γ); RL = −20 log10|Γ|; VSWR = (1+|Γ|)/(1−|Γ|). Da consegnare: curva complessa di Γ, impedenza stimata a tre frequenze e commento.

## Domande di discussione

- Dove cade il punto corrispondente a 50 Ω sulla carta di Smith?
- Perché un resistore fisico smette di essere ideale alle alte frequenze?

## File a corredo

- Script MATLAB: `matlab/plot_sparameters.m`
- Script Python: `python/plot_touchstone.py`

---

**Nota sulla sicurezza:** gli strumenti restano nel laboratorio dipartimentale. Non applicare potenze o tensioni esterne non compatibili con la strumentazione; usare correttamente i connettori RF.
**Dati di esempio:** i file con suffisso SIMULATO sono sintetici e non costituiscono misure sperimentali.
