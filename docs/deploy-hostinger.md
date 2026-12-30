# Pubblicare Laurin su Hostinger (hosting web)

Questa guida porta Laurin online su un piano **hosting web Hostinger con supporto Node.js** (Business o Cloud), con:

- **Supabase** (piano gratuito, data center UE) per il database PostgreSQL;
- **GoatCounter** (gratuito, senza cookie) per le statistiche;
- i **cron job di hPanel** per aggiornare i feed, al posto dello scheduler interno.

Sull'hosting web l'app può essere fermata quando nessuno la visita: per questo l'aggiornamento dei feed non parte dall'app ma da un cron che la "sveglia" con una richiesta.

---

## 1. Database su Supabase

1. Crea un account su [supabase.com](https://supabase.com) e un nuovo progetto.
   - **Region:** `Central EU (Frankfurt)`.
   - **Database password:** generane una lunga e salvala in un password manager.
2. Apri **Connect** (in alto nel progetto) e copia la stringa del **Session pooler** (porta `5432`). Ha questa forma:
   ```
   postgresql://postgres.<ref>:<PASSWORD>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres
   ```
   Usa il *Session pooler*, non la *Direct connection*: quest'ultima è solo IPv6 e l'hosting potrebbe non raggiungerla.
3. **Connessione cifrata.** In **Project Settings → Database → SSL Configuration** scarica il certificato (`prod-ca-2021.crt`) e salvalo nel progetto come `certs/supabase-ca.crt` (è un certificato pubblico, si può versionare). Poi aggiungi in fondo alla stringa:
   ```
   ?sslmode=verify-full&sslrootcert=certs/supabase-ca.crt
   ```
   Se la connessione fallisce con un errore di certificato, in alternativa usa `?sslmode=no-verify` (cifrata ma senza verifica del server: meno sicura, da usare solo come ripiego).

Il piano gratuito dà 500 MB: Laurin conserva gli articoli per 7 giorni, quindi ne usa una piccola parte. Supabase mette in pausa i progetti inattivi per una settimana; il cron dei feed tiene il database sempre attivo.

## 2. Statistiche su GoatCounter

1. Registrati su [goatcounter.com](https://www.goatcounter.com) e scegli un codice, ad esempio `laurin-bz`.
2. L'endpoint da usare è `https://laurin-bz.goatcounter.com/count`.
3. Nelle impostazioni del sito su GoatCounter conviene escludere le tue visite e lasciare spenta la raccolta di dati aggiuntivi.

Lo script del contatore è già incluso in Laurin (`public/vendor/goatcounter-count.js`): il browser dei lettori contatta solo l'endpoint di conteggio. Chi ha attivato *Do Not Track* o *Global Privacy Control* non viene contato.

## 3. App Node.js su Hostinger

1. In hPanel apri **Siti web → Aggiungi sito → App web Node.js** (oppure, per un dominio esistente, la sezione **Node.js**).
2. Carica il progetto da GitHub o come archivio `.zip`. **Non includere** `node_modules/`, `dist/` né il file `.env`.
3. Impostazioni di build:
   | Campo | Valore |
   |---|---|
   | Versione Node | 22 |
   | Comando di build | `npm run build` |
   | File di avvio | `dist/server.js` |
   | Package manager | npm |
4. **Variabili d'ambiente** (nella sezione dell'app):
   | Variabile | Valore |
   |---|---|
   | `DATABASE_URL` | la stringa di Supabase del punto 1 |
   | `DATABASE_POOL_MAX` | `5` |
   | `SCHEDULER_ENABLED` | `false` |
   | `CRON_SECRET` | una stringa casuale lunga (es. il risultato di `openssl rand -hex 32`) |
   | `GOATCOUNTER_ENDPOINT` | `https://laurin-bz.goatcounter.com/count` |
   | `USER_AGENT` | `Laurin/1.0 (+https://<tuo-dominio>)` |
   | `RETENTION_DAYS` | `7` |
   | `LOG_LEVEL` | `info` |

   `PORT` e `HOST` di solito li imposta Hostinger: lasciali come li propone il pannello.
5. Avvia il deploy. Al primo avvio l'app **applica da sola le migrazioni e inserisce le testate** nel database: non servono comandi a mano.
6. Controlla che risponda: `https://<tuo-dominio>/api/health` deve restituire `{"status":"ok"}`.

## 4. Cron job per i feed

In hPanel apri **Avanzate → Cron job**, scegli **Personalizzato** e crea due job.

**Aggiornamento feed, ogni 5 minuti** (`*/5 * * * *`):
```
curl -fsS -m 30 -X POST -H "Authorization: Bearer <CRON_SECRET>" https://<tuo-dominio>/api/cron/fetch
```

**Pulizia notturna, alle 3:00** (`0 3 * * *`):
```
curl -fsS -m 30 -X POST -H "Authorization: Bearer <CRON_SECRET>" https://<tuo-dominio>/api/cron/cleanup
```

L'endpoint risponde subito con `202` e lavora in background; se un giro è ancora in corso non ne avvia un secondo. Senza il segreto giusto risponde `401`; se `CRON_SECRET` è vuoto l'endpoint non esiste.

> Alternativa: se il piano permette di lanciare Node dal cron, `node dist/cli/run-jobs.js fetch` (e `cleanup`) esegue il job direttamente, senza passare dall'HTTP.

## 5. Dopo ogni aggiornamento

Il server web di Hostinger risponde da solo per tutto ciò che trova in `public/`, senza passare da Node, e la CDN tiene script e stili **per una settimana**, anche se il browser chiede una copia fresca. Per questo:

1. In hPanel apri la sezione **CDN** del sito e svuota la cache. Riguarda chi arriva per la prima volta: chi ha già visitato Laurin riceve i file nuovi dal service worker, che li chiede a un indirizzo diverso per ogni versione.
2. Controlla che il service worker arrivi da Node, con la versione compilata:
   ```
   curl -s https://<tuo-dominio>/service-worker | grep "const VERSION"
   ```
   Deve mostrare un codice come `"1e0f06f86aaa"`, diverso da quello di prima. Se mostra `__LAURIN_VERSION__` o un errore, le app installate non si aggiornano.

Non spostare mai il worker dentro `public/`: verrebbe servito con una settimana di cache e senza versione.

## 6. Dopo la messa online

- Apri il sito e controlla che le notizie compaiano dopo il primo giro del cron (fino a 5 minuti).
- Su GoatCounter dovresti vedere la tua visita (se non le hai escluse).
- **Backup:** le notizie si ricostruiscono da sole dai feed, quindi perdere il database non è grave. Se vuoi una copia: `pg_dump "<DATABASE_URL>" > laurin.sql` dal tuo computer.
- Se scegli regioni o fornitori diversi da quelli indicati qui, aggiorna la privacy policy (`public/privacy.html`).

## Sviluppo locale

Non cambia nulla: `docker compose up -d --build` avvia app e Postgres, con lo scheduler interno acceso.
