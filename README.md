# Laurin

Le notizie dell'Alto Adige / Südtirol in tre lingue (IT / DE / Ladin), in una pagina sola.

Prima versione del portale che raccoglie i titoli delle testate altoatesine (IT / DE / Ladin) e rimanda all'articolo originale. Si conservano solo titolo, estratto breve (max 280 caratteri) e immagine; gli articoli vengono cancellati dopo `RETENTION_DAYS` giorni.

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

I test d'integrazione **cancellano lo schema** del database indicato: usa un database dedicato.

```bash
TEST_DATABASE_URL=postgres://news:news@localhost:5432/news_test npm test
```

## Stato delle fonti

Tutte le 23 fonti sono registrate in `src/db/seed-data.ts`; solo alcune hanno già un feed.

| Stato | Fonti |
|---|---|
| Feed verificato, attivo | ANSA Trentino-Alto Adige (filtrato sulle località altoatesine) |
| Feed WordPress `/feed/` attivo, da confermare | Südtirol News, BZ News 24, BGS News, UnserTirol24 |
| URL candidato, disattivo | Alto Adige, l'Adige, Provincia di Bolzano (IT/DE/LAD), Radio NBC |
| Senza feed (scraping da configurare) | STOL, Dolomiten, Tageszeitung, Corriere dell'Alto Adige, il T, SALTO, La Usc di Ladins, Vinschgerwind, TGR, Rai Südtirol, Alto Adige TV, TV33, RTTR, altoadigemobilità |

Per attivare una fonte: lancia `npm run feeds:check`, correggi l'URL in `seed-data.ts` se serve e imposta `isActive: true`. Al riavvio il seed aggiorna i metadati ma **non** sovrascrive `is_active` dei feed già presenti (puoi cambiarlo anche da database).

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
- **Frontend** (`public/`): HTML/CSS/JS senza build, mobile-first, tema chiaro/scuro, interfaccia in italiano o tedesco in base al browser, filtri lingua e fonti salvati nel browser.

## API

| Endpoint | Descrizione |
|---|---|
| `GET /api/articles?lang=it,de&source=slug1,slug2&limit=30&cursor=…` | Notizie più recenti, paginate a cursore |
| `GET /api/sources` | Fonti attive con numero di feed attivi |
| `GET /api/status/feeds` | Stato di ogni feed: ultimo fetch, errore, fallimenti consecutivi |
| `GET /api/health` | Health check |

## Pubblicazione

Per mettere Laurin online su un hosting web Hostinger (Node.js), con database su Supabase, statistiche GoatCounter e aggiornamento dei feed tramite i cron job di hPanel, segui [docs/deploy-hostinger.md](docs/deploy-hostinger.md).

## Prossimi passi

1. Verificare i feed candidati e scrivere gli scraper per le fonti senza RSS.
2. Clustering della stessa notizia tra fonti diverse.
3. Proteggere `/api/status/feeds` prima della messa online.
4. Pagina "Per le testate" con contatto reale (ora `redazione@example.it`) e User-Agent con URL vero.
