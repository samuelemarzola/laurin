# Laurin: dove può fare la differenza in Alto Adige

*19 dicembre 2026 · per Samuele Marzola*

> **In una frase.** Laurin può diventare la piazza neutra dell'informazione altoatesina: il posto dove chi vive a Brunico, a Bolzano o in Val Venosta trova le notizie del proprio paese da tutte le redazioni, in tutte e tre le lingue, e da lì va a leggerle alla fonte. Nessun editore può costruirlo, perché ognuno mostra solo le proprie notizie. Per te è il miglior biglietto da visita possibile a Bolzano: un prodotto vero, usato ogni giorno, che dimostra cosa sai fare.

---

## 1. Cosa c'è di nuovo in questa versione

| Novità | Dove | Perché conta |
|---|---|---|
| **Il tuo paese**: 8 zone e 116 comuni, con le notizie di oggi | home, sezione dopo la prima pagina | Il motivo per tornare ogni giorno: le notizie di *casa tua*, da tutte le testate |
| **Pagine per comune** (`/luogo/merano`, `/luogo/val-pusteria`) | `src/api/seo.ts`, `public/places.js` | 124 pagine con titolo e descrizione propri: chi cerca "notizie Brunico" su Google arriva qui |
| **Il comune sotto ogni titolo** | schede di tutta la pagina | Si vede subito *dove* succede, e con un clic si vede il resto di quel posto |
| **Ricerca** (`?q=`) | lente nella testata | "Brennero", "A22", "Sinner": tutte le testate in una sola ricerca, umlaut compresi |
| **Feed RSS filtrati** (`/rss.xml?luogo=brunico&q=…`) | link nella sezione del paese e nei risultati | Una rassegna stampa gratuita per uffici stampa, comuni e associazioni |
| **Titoli tradotti sul dispositivo** | pulsante nella riga introduttiva (Chrome) | Il ponte tra le due comunità linguistiche, senza mandare un solo testo a un server |
| **App installabile e lettura offline** | `manifest.webmanifest`, `worker/service-worker.js` | Laurin sul telefono come un'app; in galleria o in valle senza campo restano le ultime notizie |
| **Pagina per le redazioni** | `/per-le-testate.html` | Cosa prende Laurin, cosa restituisce, come uscirne. Il robot ora si presenta e porta a questa pagina |
| **Anteprime social e SEO tecnica** | `og.png`, JSON-LD, sitemap, robots | Un link condiviso su WhatsApp o Facebook mostra il panorama di Laurin; Google conosce la ricerca del sito |
| Piccole correzioni | — | Niente più notizie doppie nelle colonne dei temi; il TODO in `redazioni.js` è chiuso; il peso dichiarato in "Come funziona" ora è quello vero |

I dettagli tecnici sono nel README e nei commenti al codice. Per l'elenco di cosa ho verificato e come, vedi il §8.

---

## 2. Il problema che Laurin risolve, in numeri

Tutti i numeri sotto vengono dal database di Laurin: articoli pubblicati negli ultimi 7 giorni, contati il 19 dicembre 2026.

### Una provincia, due flussi di notizie che non si incontrano

- **559 notizie al giorno** dalle 28 redazioni.
- Le lingue: **51,5% in italiano, 47,8% in tedesco, 0,7% in ladino**.
- Chi legge una lingua sola vede metà dell'informazione della propria provincia. Nell'Alto Adige che conta circa 540.000 abitanti (ASTAT, stima provvisoria di fine 2025), con circa due terzi di madrelingua tedesca, un quarto italiana e il 4–5% ladina (ASTAT, censimento linguistico), questa è la frattura più profonda.
- Nessuna testata ha interesse a colmarla: ognuna vive della propria comunità linguistica.

### La concentrazione si vede anche nei numeri

| Chi pubblica | Testate | Notizie in 7 giorni | Quota |
|---|---:|---:|---:|
| Gruppo Athesia (Alto Adige, STOL, SportNews) | 3 | 1.849 | **47,2%** |
| Testate indipendenti | 15 | 815 | **20,8%** |
| Altri gruppi (First Avenue, Du bist Tirol, RAI, RCS, Provincia, ANSA, Praxis, UGL) | 10 | 1.251 | 32,0% |

Tre testate dello stesso gruppo producono quasi metà del flusso; quindici indipendenti, un quinto. In un elenco cronologico, quello di qualsiasi aggregatore ingenuo o del feed di un social, metà di quello che vedi viene da un solo editore.

Laurin applica una regola diversa: in apertura, e in ogni blocco, **una storia per testata**. È una scelta editoriale esplicita, ed è quella che rende Laurin credibile agli occhi delle piccole redazioni.

La concentrazione è un tema noto. Il Post ne ha scritto nel 2016 e nel 2023. Secondo Wikipedia, l'AGCOM nel 2018 ha rilevato una concentrazione problematica in regione. Non serve a Laurin per prendere posizione: basta che sia, in modo verificabile, il posto dove tutte le testate hanno lo stesso spazio.

### L'informazione locale c'è, ma è sparpagliata

- Il **30%** delle notizie nomina un comune o una zona dell'Alto Adige.
- In una settimana compaiono **100 dei 116 comuni**.
- Le notizie della **Val Pusteria** (173 in settimana) arrivano da STOL, Rai Südtirol, UnserTirol24, SportNews, TV33 e altre testate ancora.
- Nessuno le mette insieme. Chi abita a San Candido oggi dovrebbe aprire sei siti per sapere cosa succede a casa sua.

---

## 3. Le quattro leve

### 3.1 Il paese (la leva più forte)

Le persone non cercano "notizie dell'Alto Adige": cercano **cosa succede a Lana**. La sezione "Il tuo paese" e le pagine `/luogo/<comune>` rispondono proprio a questo.

- **Abitudine.** Il comune scelto resta salvato: ogni visita si apre con le notizie di casa. È il gesto quotidiano che un aggregatore generalista non riesce a creare.
- **Ricerca su Google.** Sono 124 pagine indicizzabili, una per ogni comune e zona, con i nomi in tutte le lingue ("Ortisei / St. Ulrich in Gröden / Urtijëi"). Le ricerche del tipo "notizie + paese" sono poche per ciascun comune, ma moltiplicate per 116 diventano un flusso stabile. Inoltre le testate di solito non hanno una pagina che le soddisfi.
- **Passaparola.** "Guarda, qui ci sono tutte le notizie di Brunico" si condivide nei gruppi del paese molto più di un link a una home generica.

### 3.2 Il ponte tra le lingue

In un territorio costruito sulla convivenza, un posto dove l'italiano di Bolzano legge cosa scrive la stampa tedesca sul suo quartiere, e chi vive in Val Sarentino legge cosa scrive l'*Alto Adige*, ha un valore civico prima ancora che commerciale.

- La traduzione avviene **sul dispositivo** (Translator API di Chrome): nessun testo esce dal computer, nessun costo per Laurin.
- È opzionale e il titolo originale resta sotto il puntatore.
- **Limite onesto.** La qualità della traduzione automatica varia. In un caso "Innichen" è diventato "allegria", dentro una frase poco chiara. Il pulsante è una porta d'ingresso; l'articolo si legge alla fonte, nella sua lingua.
- **Limite di copertura.** Funziona solo nei browser che hanno il traduttore integrato: oggi Chrome su desktop. Altrove il pulsante non compare.

### 3.3 L'equità come prodotto

"Una storia per testata", la scheda di ogni redazione e la pagina per le redazioni rendono Laurin uno spazio di cui anche le testate piccole possono fidarsi.

Questa fiducia è la condizione per tutto il resto. Laurin vive dei titoli altrui: se le redazioni lo percepiscono come un parassita chiedono di uscire, se lo percepiscono come un alleato lo segnalano ai propri lettori.

### 3.4 L'infrastruttura (dove sta il valore economico)

I feed RSS con filtri (`/rss.xml?luogo=…&tema=…&q=…`) trasformano Laurin da sito a **servizio**. Possono usarli:

- un ufficio stampa che segue il proprio nome;
- un Comune che vuole le notizie su di sé;
- un'associazione di categoria che segue "turismo" in tre valli;
- un'azienda che monitora un cantiere.

Oggi è gratis e grezzo. È il seme di un prodotto (§5).

---

## 4. Per chi, e cosa ci trova

| Chi | Cosa cerca | Cosa gli dà Laurin |
|---|---|---|
| Chi vive in un paese di valle | cosa succede *lì* | "Il tuo paese", con le notizie di tutte le testate |
| Italiano di Bolzano che non legge il tedesco | sapere cosa scrive la stampa tedesca | titoli tradotti, testate DE accanto a quelle IT |
| Altoatesino di lingua tedesca | lo stesso, nell'altro verso | idem |
| Nuovo residente, lavoratore stagionale, studente | orientarsi in un sistema dei media che non conosce | le 28 redazioni spiegate, una pagina sola |
| Ufficio stampa, Comune, associazione | monitorare cosa si dice di loro | ricerca e RSS per parola o comune |
| Giornalista | il polso della giornata, cosa scrivono gli altri | "Il battito" in "Come funziona", il flusso completo |

---

## 5. Il valore per te, Samuele

### 5.1 Subito: il portfolio che nessun altro sviluppatore di Bolzano ha

Un cliente altoatesino che deve scegliere a chi affidare il proprio sito di solito vede screenshot. Con Laurin vede un prodotto **pubblico, vivo, locale e trilingue**, che usa ogni giorno. Dimostra in un colpo solo competenze che i clienti locali chiedono e faticano a trovare:

- **Bilinguismo vero**: interfaccia IT/DE, contenuti in tre lingue, nomi di luogo in tutte le versioni.
- **SEO locale**: pagine per comune, sitemap, dati strutturati.
- **Accessibilità e prestazioni**: tutta l'interfaccia sta sotto 80 KB compressi, si usa da tastiera e ha il tema scuro.
- **Dati e integrazioni**: 28 fonti, RSS e scraping, il tag geografico automatico.
- **Una PWA installabile**.

La firma in "Come funziona" ("Progettato e sviluppato da Samuele Marzola") e il link al portfolio sono già al posto giusto.

### 5.2 Nel giro di qualche mese: le relazioni

La pagina `/per-le-testate.html` è un'occasione per scrivere alle 28 redazioni, una per una, e presentare Laurin come un alleato che porta lettori.

Anche solo 3 o 4 risposte aprono porte a:

- direttori;
- uffici marketing;
- uffici stampa della Provincia e dei Comuni.

Sono esattamente le persone che commissionano siti, portali e strumenti digitali in Alto Adige.

### 5.3 Possibili entrate, dalla meno rischiosa alla più rischiosa

Sono ipotesi da validare: nessuna è stata testata sul mercato.

1. **Monitoraggio media su misura** per aziende, enti e associazioni: avvisi per parola chiave o comune, via email, con un riepilogo settimanale. La base tecnica c'è già: ricerca, luoghi, RSS. È un servizio B2B a canone, compatibile con la neutralità di Laurin, perché non tocca la pagina pubblica.
2. **Widget "Notizie dal tuo comune"** per i siti di Comuni, associazioni turistiche, hotel e pro loco: un riquadro con le ultime notizie del posto, che rimandano alle testate. Dà valore ai siti locali e porta traffico alle redazioni. Per te è anche un aggancio per vendere il rifacimento di quei siti.
3. **Sviluppo su commissione nato da Laurin**: redazioni che vogliono un sito più leggero, un Comune che vuole una sezione notizie. È probabilmente la voce con il ritorno più alto, ed è il motivo per cui Laurin conviene curarlo bene.
4. **Uno sponsor locale dichiarato**, per esempio una cooperativa, una banca locale o un ente culturale, con una riga discreta e senza tracciamento. Va valutato con cautela: uno sponsor sbagliato incrina la neutralità, che è l'asset principale.
5. **Bandi per l'innovazione** (per esempio quelli legati al NOI Techpark o alla Provincia) per i progetti di pluralismo e bilinguismo. Andrebbe verificato se un aggregatore è ammissibile.

**Da non fare**:

- pubblicità con tracciamento: distrugge la promessa sulla privacy;
- riscrivere gli articoli con l'IA: è un problema di diritto d'autore e tradisce le testate;
- paywall: Laurin non ha contenuti propri da far pagare.

---

## 6. Rischi e come governarli

| Rischio | Quanto pesa | Cosa fare |
|---|---|---|
| **Diritto degli editori sugli estratti.** La direttiva UE 2019/790 (art. 15), recepita in Italia con il d.lgs. 177/2021 (art. 43-bis della legge sul diritto d'autore), dà agli editori un diritto sull'uso online delle loro pubblicazioni. Sono esclusi i link e gli "estratti molto brevi". 280 caratteri potrebbero non rientrarci. | **Alto**: è il rischio principale | Opzioni "solo titoli" e "senza immagini" per singola testata, già pronte (`PUBLISHER_POLICIES`); prima di crescere, un parere legale su estratti e anteprime. L'AGCOM ha un regolamento sull'equo compenso (delibera 3/23/CONS): da leggere con un legale. *Questa non è consulenza legale.* |
| **Foto di anteprima.** Le immagini sono spesso di agenzia, con diritti più rigidi del testo. | Medio-alto | Togliere le immagini a chi lo chiede; valutare di mostrarle solo per le testate che le autorizzano. |
| **Scraping delle testate senza RSS.** Le condizioni d'uso dei siti possono vietarlo. | Medio | Preferire sempre l'RSS; chiedere il permesso nella lettera alle redazioni; robot identificabile (già fatto). |
| **Una testata chiede di uscire** | Basso, gestibile | La pagina per le redazioni rende l'uscita semplice: meglio un'uscita cordiale che una lite. |
| **Percezione di parte** (il nome di Samuele, uno sponsor) | Medio | Regole pubbliche e uguali per tutti; metriche di equità pubblicate (§7). |
| **Feed che si rompono** | Basso | La "sala macchine" in "Come funziona" mostra già chi non risponde; controllarla una volta a settimana. |
| **Lingua sbagliata nei feed misti.** Qualche titolo italiano di UnserTirol24 risulta etichettato come tedesco: 3 su 204 in una settimana. | Basso | Il traduttore lo riconosce e non lo storpia; resta da migliorare il riconoscimento lato server per i titoli brevi. |
| **Privacy** | Basso | Statistiche GoatCounter senza cookie; il comune scelto resta solo nel browser; la traduzione avviene sul dispositivo. |

---

## 7. Come capire se funziona

Una metrica guida, più tre di contorno. Si misurano tutte con GoatCounter, già integrato e senza cookie, più il database.

- **Metrica guida: clic verso le testate per settimana.** È il valore che Laurin restituisce al giornalismo locale, ed è il numero da mostrare alle redazioni. Ogni link in uscita è già contato per testata (`outbound/<testata>/<tema>`).
- **Equità**: la quota dei clic verso le testate indipendenti rispetto alla loro quota di notizie (oggi 20,8%). Se riceve più clic di quante notizie produce, Laurin sta davvero allargando lo spazio.
- **Radicamento**: le visite alle pagine `/luogo/*` e il numero di comuni diversi visitati.
- **Abitudine**: i visitatori di ritorno e le installazioni come app.

Non serve altro per i primi tre mesi.

---

## 8. Cosa ho verificato e cosa no

**Verificato in questa sessione**:

- **Test automatici**: 74 superati, 4 saltati come già prima (quelli che richiedono un database di test). Typecheck pulito.
- **Test nuovi**: assegnazione dei luoghi, conteggi per zona, ricerca, indirizzi assoluti nella testa delle pagine, pagine per comune, sitemap, RSS. L'RSS è letto con lo stesso parser che Laurin usa per le testate.
- **Nel browser** (Chrome headless):
  - home, sezione del paese, pagina di Merano, ricerca, pagina per le redazioni;
  - desktop e mobile (390, 360 e 320 px), tema chiaro e scuro.
- **Traduzione**: testata con un vero clic. 34 titoli tradotti; il caso del titolo italiano etichettato come tedesco è stato trovato così.
- **Lavoro della sessione**: le zone del paese hanno la stessa altezza in ogni riga. Contrasto corretto nella pagina per le redazioni. Nessuna notizia doppia nelle colonne dei temi.

**Non verificato**:

- L'installazione dell'app su un telefono vero (iOS e Android) e la lettura offline sul campo: l'assenza di rete, la rete debole e l'arrivo di una nuova versione sono stati provati solo in Chromium, con un telefono simulato.
- Le anteprime su WhatsApp e Facebook: gli indirizzi sono assoluti e l'immagine esiste, ma serve il sito online con `SITE_URL` per provarle.
- La traduzione su browser diversi da Chrome: lì il pulsante semplicemente non compare (comportamento previsto, non provato su Safari o Firefox).
- I dati esterni del §2: popolazione e lingue vengono da fonti ASTAT riportate dalla stampa, non dal sito ASTAT direttamente.

---

## 9. I prossimi 90 giorni

**Prima di Natale (questa settimana)**

1. Pubblicare con `SITE_URL` impostato. Senza, RSS, sitemap e anteprime usano l'indirizzo della richiesta, e il robot si presenta solo come `Laurin/1.0`.
2. Inviare la sitemap a Google Search Console.
3. Un post personale tuo: "Ho costruito Laurin, le notizie di tutto l'Alto Adige e del tuo paese in un posto solo". A Natale si torna in valle, ed è il momento giusto per "le notizie di casa".

**Gennaio**

4. Una mail a ciascuna delle 28 redazioni, con il link a `/per-le-testate.html` e i numeri dei clic che Laurin ha portato loro.
5. ~~Opzione "solo titoli / senza immagini" per singola testata~~: fatta (`PUBLISHER_POLICIES`).

**Febbraio–marzo**

6. Il widget "Notizie dal tuo comune" in prova con 2 Comuni o associazioni turistiche.
7. Un prototipo di monitoraggio via email per 2–3 enti o aziende, gratis in cambio di feedback, poi a canone.
8. Una revisione delle metriche del §7 e la decisione su cosa tenere.

---

### Fonti esterne

- Popolazione e dinamica demografica: [ISTAT, Censimento e dinamica della popolazione 2025](https://www.istat.it/wp-content/uploads/2026/12/Censiment-e-dinamica-popolazione-31122025.pdf); [il Dolomiti, dati ASTAT 2025](https://www.ildolomiti.it/societa/2026/in-alto-adige-si-muore-piu-di-quanto-si-nasce-la-popolazione-aumenta-solo-grazie-ai-migranti) (contenuto marcato come sponsorizzato).
- Censimento linguistico: [ASTAT, infografica](https://astat.provinz.bz.it/downloads/Infografik_Infografica.pdf); [Eurac, Rapporto autonomia Alto Adige 2025](https://works.eurac.edu/Rapporto-autonomia-Alto-Adige-2025.pdf).
- Gruppo Athesia e concentrazione: [Il Post, 2016](https://www.ilpost.it/2016/10/14/quotidiani-alto-adige-dolomiten-athesia/); [Il Post, 2023](https://www.ilpost.it/2023/04/06/caso-gruppo-athesia-trentino-alto-adige/); [Athesia, divisione media](https://www.athesia.com/en/divisions/german-media); [Wikipedia, Dolomiten](https://en.wikipedia.org/wiki/Dolomiten).
