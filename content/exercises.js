window.RF_EXERCISES = [
  {
    id:'E01',slug:'calibrazione',title:'Calibrazione del LiteVNA',level:'Base',minutes:90,category:'Fondamenti',
    summary:'Impostazione della misura e calibrazione a una o due porte. Piano di riferimento, controlli e verifica.',
    objective:'Comprendere il ruolo della calibrazione e imparare a verificare la qualità del riferimento di misura.',
    theory:'Il VNA misura rapporti complessi tra onde incidenti e riflesse/trasmesse. Cavi, adattatori e connettori introducono errori sistematici: una corretta calibrazione porta il piano di riferimento ai connettori desiderati. Per misure a una porta si utilizzano generalmente standard Open, Short e Load; a due porte si aggiunge una connessione Through secondo le procedure supportate dal dispositivo.',
    equipment:['LiteVNA','Kit di calibrazione compatibile','Cavi SMA','Carico 50 Ω'],
    steps:['Ispezionare e pulire connettori e cavi, senza applicare coppie eccessive.','Impostare intervallo di frequenza, punti di scansione e parametri S desiderati.','Eseguire la calibrazione seguendo il firmware/software disponibile, collegando correttamente ciascuno standard.','Misurare un carico da 50 Ω e verificare che |S11| sia piccolo nel range scelto.','Collegare un cavo o un dispositivo noto e valutare l’effetto dell’eventuale spostamento del piano di riferimento.','Salvare impostazioni e misura in formato Touchstone quando disponibile.'],
    questions:['Perché calibrare nuovamente dopo avere cambiato i cavi?','Quali errori introduce uno standard di calibrazione non adatto alla banda?'],
    files:[['Scheda esercitazione','docs/esercitazioni/E01_calibrazione.md'],['Script MATLAB','matlab/plot_sparameters.m'],['Script Python','python/plot_touchstone.py']]
  },
  {
    id:'E02',slug:'impedenza',title:'Impedenza, S₁₁ e carta di Smith',level:'Base',minutes:120,category:'Parametri S',
    summary:'Misura di coefficienti di riflessione su carichi resistivi e reattivi; conversione in impedenza.',
    objective:'Ricavare l’impedenza complessa da S11 e interpretarne la posizione sulla carta di Smith.',
    theory:'Con impedenza di riferimento Z0=50 Ω, il coefficiente di riflessione vale Γ=(ZL−Z0)/(ZL+Z0). Invertendo: ZL=Z0(1+Γ)/(1−Γ). Il return loss è −20 log10|Γ| e il VSWR è (1+|Γ|)/(1−|Γ|), valido per |Γ| inferiore a 1.',
    equipment:['LiteVNA','Kit SOL','Carichi 25/50/100 Ω (se disponibili)','Campioni RLC'],
    steps:['Calibrare la porta di riflessione nella banda selezionata.','Misurare S11 di un carico nominale da 50 Ω, poi degli altri carichi disponibili.','Esportare i dati complessi in Touchstone.','Calcolare ZL da Γ e rappresentare modulo, fase e carta di Smith.','Confrontare risultati e modello nominale considerando parassiti e tolleranze.'],
    questions:['Dove cade il punto corrispondente a 50 Ω sulla carta di Smith?','Perché un resistore fisico smette di essere ideale alle alte frequenze?'],
    files:[['Scheda esercitazione','docs/esercitazioni/E02_impedenza.md'],['Script MATLAB','matlab/plot_sparameters.m'],['Script Python','python/plot_touchstone.py']]
  },
  {
    id:'E03',slug:'filtri',title:'Caratterizzazione di filtri RF',level:'Intermedio',minutes:120,category:'Parametri S',
    summary:'Misura di S21 e S11 di un filtro, perdita di inserzione, banda passante e frequenze a −3 dB.',
    objective:'Confrontare una risposta di filtro misurata con specifiche e comportamento atteso.',
    theory:'Per una rete a due porte adattata a 50 Ω, S21 rappresenta la trasmissione complessa. Il modulo in dB è 20 log10|S21|. Per un filtro passa-banda le frequenze a −3 dB sono definite rispetto al massimo di trasmissione della banda considerata.',
    equipment:['LiteVNA','Filtro RF compatibile','Due cavi SMA','Kit SOLT'],
    steps:['Controllare la frequenza e la potenza ammesse dal filtro.','Eseguire una calibrazione a due porte al piano dei cavi di test.','Misurare S11 e S21 nella banda passante e nelle bande attenuate.','Esportare un file .s2p, determinare frequenza centrale e larghezza di banda a −3 dB.','Confrontare la perdita di inserzione con la specifica del componente.'],
    questions:['Qual è la differenza tra perdita di inserzione e return loss?','In che modo una calibrazione incompleta altera la stima di S21?'],
    files:[['Scheda esercitazione','docs/esercitazioni/E03_filtri.md'],['Dataset simulato .s2p','datasets/filtro_demo_SIMULATO.s2p'],['Script Python','python/plot_touchstone.py'],['Script MATLAB','matlab/plot_sparameters.m']]
  },
  {
    id:'E04',slug:'cavi',title:'Fase e ritardo di gruppo nei cavi',level:'Intermedio',minutes:120,category:'Linee di trasmissione',
    summary:'Misura della fase di S21 e stima di ritardo, lunghezza elettrica e velocità di propagazione.',
    objective:'Collegare la variazione della fase alla propagazione su una linea di trasmissione.',
    theory:'Per un tratto di cavo ben adattato la fase di S21 varia approssimativamente come φ(f)=−2πfτ+φ0. Il ritardo di gruppo si ricava da τg=−(1/2π)dφ/df dopo unwrapping della fase. La velocità di propagazione stimata è vp=L/τ.',
    equipment:['LiteVNA','Due cavi coassiali di lunghezza nota','Kit SOLT'],
    steps:['Calibrare a due porte senza includere il cavo sotto test nel riferimento.','Misurare S21 del primo cavo e salvare il file .s2p.','Ripetere per un cavo di lunghezza diversa.','Eseguire unwrapping della fase, calcolare la derivata numerica e il ritardo.','Confrontare il ritardo misurato con il dato nominale di fattore di velocità del cavo.'],
    questions:['Perché occorre eliminare i salti di fase di 360°?','Quando la derivata numerica della fase è instabile?'],
    files:[['Scheda esercitazione','docs/esercitazioni/E04_cavi.md'],['Script Python','python/plot_touchstone.py'],['Script MATLAB','matlab/plot_sparameters.m']]
  },
  {
    id:'E05',slug:'antenne',title:'Risonanza e adattamento di antenne',level:'Intermedio',minutes:120,category:'Antenne',
    summary:'Misura di S11 e banda di adattamento di una antenna; influenza dell’ambiente e del cavo.',
    objective:'Identificare risonanza, banda adattata e sensibilità della misura alle condizioni ambientali.',
    theory:'La misura di S11 caratterizza l’adattamento alla porta dell’antenna, ma da sola non misura guadagno, rendimento né diagramma di radiazione. Vicinanza di oggetti e posizione del cavo possono modificare la risposta.',
    equipment:['LiteVNA','Antenna RF compatibile','Cavo SMA','Kit SOL'],
    steps:['Definire banda di interesse e piano di calibrazione.','Misurare S11 con l’antenna lontana da oggetti metallici e dal corpo.','Individuare frequenza del minimo di |S11| e intervallo con return loss migliore di 10 dB, se presente.','Ripetere spostando intenzionalmente l’antenna o il cavo e confrontare.','Documentare geometria e condizioni ambientali insieme ai risultati.'],
    questions:['Perché il minimo di S11 non coincide necessariamente con il massimo rendimento?','In che modo la presenza di una mano altera la misura?'],
    files:[['Scheda esercitazione','docs/esercitazioni/E05_antenne.md'],['Dataset simulato .s1p','datasets/antenna_demo_SIMULATO.s1p'],['Script MATLAB','matlab/plot_sparameters.m'],['Script Python','python/plot_touchstone.py']]
  },
  {
    id:'E06',slug:'touchstone',title:'Elaborazione dei dati con MATLAB e Python',level:'Base',minutes:90,category:'Analisi dati',
    summary:'Importazione Touchstone, grafici di modulo/fase, stima di ritardo di gruppo ed esportazione di risultati.',
    objective:'Creare una procedura riproducibile di post-processing per le misure del laboratorio.',
    theory:'I file Touchstone memorizzano frequenze e parametri S complessi in rappresentazioni RI, MA o DB, con unità e impedenza di riferimento dichiarate nell’intestazione. Prima di analizzare i dati occorre controllare formato e unità.',
    equipment:['Computer con MATLAB o Python','File Touchstone','LiteVNA (facoltativo)'],
    steps:['Scaricare il dataset di esempio esplicitamente marcato come simulato.','Importare il file con lo script fornito in MATLAB o Python.','Tracciare |S11| e |S21| in dB quando disponibili.','Calcolare fase unwrap e ritardo di gruppo per un parametro a scelta.','Esportare un grafico e una tabella con risultati riproducibili.'],
    questions:['Quale convenzione è usata per l’impedenza di riferimento nel file?','Perché l’unwrapping della fase va fatto prima di derivarla?'],
    files:[['Scheda esercitazione','docs/esercitazioni/E06_touchstone.md'],['Script MATLAB','matlab/plot_sparameters.m'],['Script Python','python/plot_touchstone.py'],['Esempio .s2p','datasets/filtro_demo_SIMULATO.s2p']]
  }
];
