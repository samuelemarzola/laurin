import path from "node:path";
import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import fastifyCompress from "@fastify/compress";
import { config } from "./config.js";
import { createDatabase } from "./db/client.js";
import { runMigrations } from "./db/migrate.js";
import { seedSources } from "./db/seed.js";
import { sourceSeeds } from "./db/seed-data.js";
import { registerApiRoutes } from "./api/routes.js";
import { createJobRunner, startScheduler } from "./scheduler/jobs.js";
import { registerCronRoutes } from "./api/cron-routes.js";
import { registerServiceWorkerRoute } from "./api/service-worker.js";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");

async function main(): Promise<void> {
  const app = Fastify({
    logger: {
      level: config.logLevel,
      // Privacy: request logs keep method and path only, never the visitor's IP address or port
      serializers: { req: (request) => ({ method: request.method, url: request.url }) },
    },
  });
  const { db, close } = createDatabase();

  await runMigrations(db);
  await seedSources(db, sourceSeeds);

  // Text responses (HTML, CSS, JS, JSON) go out gzip/brotli; images are already compressed
  await app.register(fastifyCompress, { threshold: 1024 });
  await registerApiRoutes(app, db);
  const jobs = createJobRunner(db, app.log);
  await registerCronRoutes(app, jobs, config.cronSecret);
  await registerServiceWorkerRoute(app, PUBLIC_DIR);
  await app.register(fastifyStatic, {
    root: PUBLIC_DIR,
    // Fonts never change under the same name; pages, styles and scripts revalidate via ETag. no-cache is
    // written out (not left to the default max-age=0) so that a CDN in between revalidates too. On Hostinger this
    // does not run: its web server answers for public/ by itself, with a week of cache. What must be fresh
    // there either comes from a Node route or is asked with ?v= (see api/service-worker.ts).
    setHeaders: (response, filePath) => {
      const immutable = filePath.includes(`${path.sep}fonts${path.sep}`);
      response.header("cache-control", immutable ? "public, max-age=31536000, immutable" : "no-cache");
    },
  });

  // A wrong address gets the 404 page, not raw JSON; the API keeps answering in JSON
  app.setNotFoundHandler((request, reply) => {
    if (request.method === "GET" && !request.url.startsWith("/api/") && request.headers.accept?.includes("text/html")) {
      return reply.code(404).type("text/html; charset=utf-8").sendFile("404.html");
    }
    return reply.code(404).send({ error: "Not found" });
  });

  const stopScheduler = config.schedulerEnabled ? startScheduler(jobs) : () => {};
  if (!config.schedulerEnabled) app.log.info({ cronEndpoints: Boolean(config.cronSecret) }, "In-process scheduler off: jobs run from the host's cron");

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Shutting down");
    stopScheduler();
    await app.close();
    await close();
    process.exit(0);
  };
  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ port: config.port, host: config.host });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
