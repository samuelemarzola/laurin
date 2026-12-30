/**
 * Serves the service worker (worker/service-worker.js) at /service-worker, with its version filled in.
 *
 * The file is outside public/ and its address has no extension because of how Hostinger works: its web
 * server answers whatever exists in public/ without asking Node, and its CDN keeps .js files for a week. An
 * address that only Node knows arrives fresh, like the home page.
 *
 * The service worker answers pages, styles and scripts from the phone's cache, so readers get a new release
 * only when the worker itself changes. A number raised by hand would be forgotten sooner or later, and a
 * forgotten one leaves every installed app on the old version. The version is therefore a hash of the files
 * the worker stores: any change to them is a new version, and a restart without changes is not.
 */
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type { FastifyInstance } from "fastify";

const WORKER_FILE = path.resolve(process.cwd(), "worker", "service-worker.js");
const VERSION_PLACEHOLDER = "__LAURIN_VERSION__";
/** Never stored by the worker: a new outlet logo must not make every phone download the shell again. */
const NOT_IN_SHELL = [`logos${path.sep}`, `vendor${path.sep}`, "og.png"];

/** A short hash of the name and content of every file in `publicDir` that the service worker may store. */
export async function shellVersion(publicDir: string): Promise<string> {
  const entries = await readdir(publicDir, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name !== ".DS_Store")
    .map((entry) => path.relative(publicDir, path.join(entry.parentPath, entry.name)))
    .filter((file) => !NOT_IN_SHELL.some((excluded) => file.startsWith(excluded)))
    // The order in which a disk lists its files is not guaranteed, and it would change the hash
    .sort();

  const hash = createHash("sha256");
  for (const file of files) hash.update(file).update(await readFile(path.join(publicDir, file)));
  return hash.digest("hex").slice(0, 12);
}

export async function versionedServiceWorker(publicDir: string): Promise<string> {
  const source = await readFile(WORKER_FILE, "utf8");
  if (!source.includes(VERSION_PLACEHOLDER)) throw new Error(`${WORKER_FILE} has no ${VERSION_PLACEHOLDER} to fill in`);
  return source.replace(VERSION_PLACEHOLDER, await shellVersion(publicDir));
}

export async function registerServiceWorkerRoute(app: FastifyInstance, publicDir: string): Promise<void> {
  // Computed once: on a server the files change only with a deploy, which restarts the app
  const source = await versionedServiceWorker(publicDir);
  app.get("/service-worker", async (_request, reply) => {
    reply.header("Cache-Control", "no-cache");
    return reply.type("text/javascript; charset=utf-8").send(source);
  });
}
