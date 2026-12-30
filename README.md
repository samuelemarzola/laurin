# Laurin

Le notizie dell'Alto Adige / Südtirol in tre lingue (IT / DE / Ladin), in una pagina sola.

Il portale raccoglie i titoli di 28 redazioni altoatesine (IT / DE / Ladin) e rimanda sempre all'articolo originale. Si conservano solo titolo, estratto breve (max 280 caratteri) e immagine; gli articoli vengono cancellati dopo `RETENTION_DAYS` giorni.

Oltre alla prima pagina: le notizie per comune (`/luogo/merano`, 116 comuni e 8 zone), la ricerca, i feed RSS filtrati, la traduzione dei titoli sul dispositivo e l'installazione come app. Perché tutto questo, e cosa può valere: [docs/strategia.md](docs/strategia.md).

## Avvio rapido (Docker)

```bash
docker compose up --build
```

Apri http://localhost:3000. All'avvio l'app applica le migrazioni, carica le 23 fonti e inizia a leggere i feed attivi.

## Sviluppo locale

```bash
cp .env.example .env
docker compose up -d db
npm install
npm run dev
```

| Comando | Cosa fa |
|---|---|
| `npm run dev` | Server con reload automatico |
| `npm test` | Unit test; con `TEST_DATABASE_URL` anche i test d'integrazione su PostgreSQL |
| `npm run feeds:check` | Prova tutti i feed (anche quelli disattivi) senza salvare nulla |
| `npm run feeds:fetch` | Legge subito tutti i feed attivi |
| `npm run db:generate` | Genera una migrazione dopo una modifica a `src/db/schema.ts` |
| `npm run places:backfill` | Assegna i comuni alle notizie già salvate (`-- --all` le ricalcola tutte) |

I test d'integrazione **cancellano lo schema** del database indicato: usa un database dedicato.

```bash
TEST_DATABASE_URL=postgres://news:news@localhost:5432/news_test npm test
```

## Stato delle fonti

Le fonti sono registrate in `src/db/seed-data.ts`. L'elenco aggiornato, con quante notizie ha scritto oggi ogni redazione, è su `/redazioni.html`; lo stato di ogni feed (ultima lettura, errori) su `/come-funziona.html#desk` e in `GET /api/status/feeds`. Dolomiten è registrato senza feed: la sua edizione online è STOL.

Per attivare una fonte: lancia `npm run feeds:check`, correggi l'URL in `seed-data.ts` se serve e imposta `isActive: true`. Al riavvio il seed aggiorna i metadati ma **non** sovrascrive `is_active` dei feed già presenti (puoi cambiarlo anche da database).

### Una fonte risponde 429 (Too Many Requests)

Il sito della testata sta limitando l'IP del server: dal proprio computer lo stesso feed può funzionare. Laurin si comporta così:

- **Il feed** viene riletto sempre più di rado (intervallo × 2^errori, massimo × 16: `src/scheduler/due-feeds.ts`). È l'unica richiesta che continua, perché serve a scoprire quando il sito riapre.
- **Foto, loghi e pagine degli articoli** dello stesso host si fermano per il tempo indicato da `Retry-After` (massimo 24 ore) o, se manca, per 6 ore (`src/ingestion/host-cooldown.ts`). Ripartono prima se il feed torna a rispondere.

Se il blocco dura giorni, va chiesto alla testata di autorizzare l'IP in uscita del server. Il limite non va aggirato con proxy o user agent falsi.

### Fonti senza RSS: scraping

Un feed con `ingestionMethod: "scraping"` usa una configurazione di selettori CSS:

```ts
{
  url: "https://www.tageszeitung.it/kat/news/",
  language: "de",
  ingestionMethod: "scraping",
  scraperConfig: {
    itemSelector: "article",
    titleSelector: "h2",
    linkSelector: "a",
    summarySelector: ".excerpt",
    imageSelector: "img",
    dateSelector: "time",
    dateAttribute: "datetime",
  },
  isActive: true,
}
```

Prima di attivare uno scraper controlla `robots.txt` e i termini d'uso della testata.

## Come funziona

- **Scheduler** (`src/scheduler`): ogni 5 minuti legge i feed scaduti in base a `fetch_interval_minutes` della fonte. I feed in errore vengono ritentati sempre più di rado (fino a 16× l'intervallo). Ogni notte alle 3 cancella gli articoli più vecchi della retention.
- **Ingestion** (`src/ingestion`): parser RSS e scraper restituiscono lo stesso formato; titoli e testi vengono ripuliti dall'HTML, le date future vengono riportate all'ora di lettura, i duplicati (stessa fonte + URL) ignorati.
- **Filtro regionale**: i feed che coprono tutto il Trentino-Alto Adige (`includeKeywords`) tengono solo le notizie che citano località altoatesine (`src/ingestion/region-filter.ts`).
- **Luoghi** (`src/places`): un dizionario di 116 comuni e 8 zone, con i nomi in italiano, tedesco e ladino, riconosce dove succede ogni notizia (titolo, estratto e sezione dell'indirizzo) e lo salva in `articles.places`. Le date-linea delle redazioni ("Bozen – ") e gli enti provinciali non contano: dicono dove sta la redazione, non dove succede il fatto.
- **Frontend** (`public/`): HTML/CSS/JS senza build, mobile-first, tema chiaro/scuro, interfaccia in italiano o tedesco in base al browser, filtri lingua e fonti salvati nel browser.
  - `places.js`: la sezione "Il tuo paese", il comune sotto ogni titolo, le pagine `/luogo/<comune>`.
  - `translate.js`: traduce i titoli dell'altra lingua con il traduttore integrato del browser (Chrome), sul dispositivo; dove manca, il pulsante non compare.
  - `worker/service-worker.js` (fuori da `public/`, servito da Node su `/service-worker`) e `manifest.webmanifest`: Laurin si installa come app e si apre subito, perché pagine, stili e script arrivano dal telefono. Le notizie restano "prima la rete": se non risponde entro qualche secondo, o manca, compaiono le ultime salvate con l'ora del salvataggio.
    - **Versione automatica.** È un hash dei file di `public/` calcolato all'avvio (`src/api/service-worker.ts`): dopo un deploy i telefoni scaricano la versione nuova in sottofondo e la usano dalla pagina successiva. Non c'è nessun numero da alzare a mano.
    - **Un file nuovo caricato da una pagina** va aggiunto a `SHELL` nel worker e, se è un modulo importato, ai `modulepreload` della pagina: `src/pwa.test.ts` fallisce se manca.
    - **In sviluppo** su `http://localhost:3000` il worker chiede prima alla rete, così le modifiche si vedono al ricaricamento. Per provare il comportamento reale usa `http://127.0.0.1:3000`.
  - `pwa.js`: registra il worker da ogni pagina e si accorge delle versioni nuove. Se ce n'è una pronta, "trascina per aggiornare" e "Mostra" ricaricano la pagina invece delle sole notizie.
  - `offline.html`: compare senza rete al posto di una pagina che non è sul telefono.
  - `icons/screenshots/`: le immagini della finestra di installazione su Android. Sono scattate senza le foto delle testate e senza titoli di cronaca nera: se le rifai, mantieni la stessa regola.
  - `app-shell.js`: solo nell'app installata su telefono o tablet (classe `is-app` su `<html>`). Barra di navigazione in basso, trascina per aggiornare, transizioni tra le pagine, avviso offline. Una pagina risponde alla barra con `connectPage` (vedi `app.js`); le altre seguono i link.
  - `launch.js`: la schermata di avvio animata dell'app installata. Riprende dall'immagine fissa del telefono e resta finché le notizie non sono pronte (minimo 0,9 s, massimo 3 s). Compare solo all'apertura: lo decide lo script inline in `index.html`. Se cambia il logo, va cambiato anche lì.
  - `icons/splash/`: schermate di avvio per iPhone. Per aggiungere un modello: `SCREENS` in `src/cli/generate-splash.ts`, poi `npm run splash:generate`, che riscrive anche i tag in `index.html`.

## API

| Endpoint | Descrizione |
|---|---|
| `GET /api/articles?lang=it,de&source=slug1,slug2&category=sport&place=merano&q=brennero&limit=30&cursor=…` | Notizie più recenti, paginate a cursore; `place` accetta un comune o una zona, `q` cerca nel titolo e nell'estratto (umlaut inclusi) |
| `GET /api/places` | Zone e comuni con il numero di notizie di oggi e della settimana |
| `GET /api/sources` | Fonti attive con numero di feed attivi |
| `GET /api/status/feeds` | Stato di ogni feed: ultimo fetch, errore, fallimenti consecutivi |
| `GET /api/health` | Health check |
| `GET /rss.xml?lang&fonti&tema&luogo&q` | Feed RSS 2.0 delle ultime 50 notizie, con gli stessi filtri della pagina |
| `GET /luogo/<slug>` | La home filtrata su un comune o una zona, con titolo e descrizione propri per i motori di ricerca |
| `GET /sitemap.xml`, `GET /robots.txt` | Pagine da indicizzare (i comuni con notizie in settimana) e regole per i crawler |

## Pubblicazione

Le richieste delle testate si soddisfano con `PUBLISHER_POLICIES` (es. `stol:solo-titoli,salto:senza-immagini`) e un riavvio: `senza-immagini` toglie la foto (al suo posto il segnaposto con il logo), `solo-titoli` anche l'estratto. Vale per pagina, RSS e proxy delle immagini.

Prima di pubblicare imposta `SITE_URL` (l'indirizzo pubblico, senza `/` finale): lo usano RSS, sitemap, link canonici, anteprime social e il nome con cui il robot si presenta alle redazioni (`Laurin/1.0 (+<SITE_URL>/per-le-testate.html)`).

Per mettere Laurin online su un hosting web Hostinger (Node.js), con database su Supabase, statistiche GoatCounter e aggiornamento dei feed tramite i cron job di hPanel, segui [docs/deploy-hostinger.md](docs/deploy-hostinger.md).

## Dipendenze e sicurezza

Alcune librerie dirette non hanno ancora una versione che usi le dipendenze corrette. Il blocco `overrides` di `package.json` le forza alla versione sicura:

| Override | Perché | Quando toglierlo |
| --- | --- | --- |
| `@fastify/static` → `glob` 15 | Regole di esclusione aggirabili in glob 14 | Quando `@fastify/static` passa a glob 15 |
| `esbuild` 0.28 (globale) | Il server di sviluppo di esbuild 0.18 risponde a qualsiasi sito; riguarda solo lo sviluppo. È globale perché npm 10, usato dall'immagine Docker, ignora la forma annidata sotto `drizzle-kit` | Quando drizzle-kit abbandona `@esbuild-kit` |

**Niente `cheerio`.** L'HTML delle testate si legge con `htmlparser2`, `css-select` e `domutils`, usate direttamente in `src/ingestion/html.ts`. L'ultima versione di cheerio (1.2.0) è legata a `domutils` 3, che una pagina ostile può bloccare. In più, `html.ts` smette di leggere oltre i 1.000 elementi annidati: anche le versioni corrette rallentano col quadrato della profondità.

Dopo ogni modifica agli override: `npm ci`, `npm run typecheck`, `npm test`, `npx drizzle-kit check`, `npm run feeds:check` e `docker build .` (la versione di npm nell'immagine è diversa da quella locale).

## Prossimi passi

Il piano completo, con priorità e metriche, è in [docs/strategia.md](docs/strategia.md). In breve:

1. Pubblicare con `SITE_URL` impostato, inviare la sitemap a Google Search Console.
2. Presentare Laurin alle 28 redazioni con la pagina `/per-le-testate.html`.
3. Opzioni per singola testata (solo titoli, senza immagini) da attivare su richiesta.
4. Migliorare il riconoscimento della lingua per i titoli brevi dei feed misti (es. UnserTirol24).
