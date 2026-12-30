/**
 * The installable side of Laurin: what the service worker stores, what the pages preload, and what the
 * worker answers when the network is there, slow, broken or gone. worker/service-worker.js runs here in a small stand-in of
 * the browser (caches, fetch, clients), since Node has no service workers.
 */
import { existsSync, readFileSync } from "node:fs";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import vm from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { shellVersion, versionedServiceWorker } from "./api/service-worker.js";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");
const ORIGIN = "https://laurin.test";
const readPublic = (file: string) => readFileSync(path.join(PUBLIC_DIR, file), "utf8");
const WORKER_SOURCE = readFileSync(path.resolve(process.cwd(), "worker", "service-worker.js"), "utf8");

/** Every module a script loads, directly or through another one, dynamic imports included. */
function importedModules(entry: string, found = new Set<string>()): Set<string> {
  for (const [, file] of readPublic(entry).matchAll(/(?:from |import\()"\.\/([\w-]+\.js)"/g)) {
    if (!file || found.has(file)) continue;
    found.add(file);
    importedModules(file, found);
  }
  return found;
}

/* ---------- A browser small enough for the worker ---------- */

type Listener = (event: Record<string, unknown>) => void;

class FakeCache {
  readonly entries = new Map<string, Response>();
  private key(request: Request | string, ignoreSearch = false): string {
    const url = new URL(typeof request === "string" ? request : request.url, ORIGIN);
    return ignoreSearch ? url.pathname : url.pathname + url.search;
  }
  async match(request: Request | string, options: { ignoreSearch?: boolean } = {}) {
    return this.entries.get(this.key(request, options.ignoreSearch))?.clone();
  }
  async put(request: Request | string, response: Response) {
    this.entries.delete(this.key(request));
    this.entries.set(this.key(request), response);
  }
  async keys() {
    return [...this.entries.keys()].map((key) => new Request(ORIGIN + key));
  }
  async delete(request: Request) {
    return this.entries.delete(this.key(request));
  }
}

function startWorker(hostname = "laurin.test") {
  const listeners = new Map<string, Listener>();
  const stores = new Map<string, FakeCache>();
  const network = vi.fn(async (request: Request) => new Response(`network ${new URL(request.url).pathname}`, { headers: { date: "Wed, 30 Dec 2026 10:00:00 GMT" } }));
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new FakeCache());
      return stores.get(name)!;
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (request: Request | string) => {
      for (const store of stores.values()) {
        const found = await store.match(request);
        if (found) return found;
      }
      return undefined;
    },
  };
  /** Relative addresses resolve against the site, as they do in a worker. */
  class SiteRequest extends Request {
    constructor(input: string | Request, init?: RequestInit) {
      super(typeof input === "string" ? new URL(input, ORIGIN) : input, init);
    }
  }
  const self = {
    location: { hostname, origin: ORIGIN },
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };
  const fetch = (request: Request) => network(request);
  // Timers are read at call time, so vitest's fake ones apply inside the worker too
  const setTimeoutNow = (...args: Parameters<typeof setTimeout>) => setTimeout(...args);
  vm.runInNewContext(WORKER_SOURCE.replace("__LAURIN_VERSION__", "test"), { self, caches, fetch, AbortSignal, URL, Headers, Response, Request: SiteRequest, setTimeout: setTimeoutNow });

  const lifecycle = async (type: "install" | "activate") => {
    let work: unknown;
    listeners.get(type)!({ waitUntil: (promise: unknown) => (work = promise) });
    await work;
  };
  /** What the worker answers; undefined when it leaves the request to the browser. */
  const ask = (address: string, { navigate = false } = {}): Promise<Response> | undefined => {
    const request = new Request(ORIGIN + address);
    // Node refuses to build a request with mode "navigate": only browsers create them
    if (navigate) Object.defineProperty(request, "mode", { value: "navigate" });
    let answer: Promise<Response> | undefined;
    listeners.get("fetch")!({ request, waitUntil: () => {}, respondWith: (response: Promise<Response>) => (answer = response) });
    return answer;
  };
  return { ask, lifecycle, network, stores };
}

const offline = async () => {
  throw new TypeError("Failed to fetch");
};
const never = () => new Promise<Response>(() => {});
const textOf = async (answer: Promise<Response> | undefined) => (await answer!).text();

/* ---------- Files ---------- */

describe("the shell", () => {
  const list = WORKER_SOURCE.slice(WORKER_SOURCE.indexOf("const SHELL = ["));
  const shell = [...list.slice(0, list.indexOf("];")).matchAll(/^\s+"([^"]+)",$/gm)].map(([, file]) => file!);

  it("lists only files that exist: one missing file would block every update", () => {
    expect(shell.length).toBeGreaterThan(20);
    expect(shell.filter((file) => file !== "/" && !existsSync(path.join(PUBLIC_DIR, file)))).toEqual([]);
  });

  it("contains every script and style of its pages, imports included", () => {
    const pages = ["/index.html", ...shell].filter((file) => file.endsWith(".html"));
    const needed = pages.flatMap((page) => [...readPublic(page).matchAll(/(?:src|href)="\/([\w/-]+\.(?:js|css))"/g)].map(([, file]) => file!));
    const withImports = needed.flatMap((file) => (file.endsWith(".js") ? [file, ...importedModules(file)] : [file]));
    expect([...new Set(withImports)].filter((file) => !shell.includes(`/${file}`))).toEqual([]);
  });

  it.each([["index.html", "app.js"], ["redazioni.html", "redazioni.js"], ["come-funziona.html", "come-funziona.js"]])("%s preloads what %s imports", (page, script) => {
    const preloaded = [...readPublic(page).matchAll(/rel="modulepreload" href="\/([^"]+)"/g)].map(([, file]) => file!);
    // app-shell.js has its own render-blocking tag in the <head>
    const imported = [...importedModules(script)].filter((file) => file !== "app-shell.js");
    expect(imported.filter((file) => !preloaded.includes(file))).toEqual([]);
    expect(preloaded.filter((file) => !existsSync(path.join(PUBLIC_DIR, file)))).toEqual([]);
  });
});

describe("the manifest", () => {
  const manifest = JSON.parse(readPublic("manifest.webmanifest"));
  const images = [...manifest.icons, ...manifest.shortcuts.flatMap((shortcut: { icons: unknown[] }) => shortcut.icons), ...(manifest.screenshots ?? [])];

  it("declares the real size of every image: browsers drop the ones that lie", () => {
    for (const { src, sizes } of images) {
      const png = readFileSync(path.join(PUBLIC_DIR, src));
      expect(`${src} ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(`${src} ${sizes}`);
    }
  });
});

describe("the version", () => {
  let copy: string;
  beforeEach(async () => {
    copy = await mkdtemp(path.join(tmpdir(), "laurin-public-"));
    await cp(PUBLIC_DIR, copy, { recursive: true });
  });
  afterEach(() => rm(copy, { recursive: true, force: true }));

  it("stays the same without changes, and changes with any file of the shell", async () => {
    const before = await shellVersion(copy);
    expect(await shellVersion(copy)).toBe(before);
    await writeFile(path.join(copy, "styles.css"), "body { color: red }");
    expect(await shellVersion(copy)).not.toBe(before);
  });

  it("ignores outlet logos, which the worker does not store", async () => {
    const before = await shellVersion(copy);
    await writeFile(path.join(copy, "logos", "new-outlet.svg"), "<svg/>");
    expect(await shellVersion(copy)).toBe(before);
  });

  it("is written into the served script", async () => {
    expect(await versionedServiceWorker(copy)).toContain(`const VERSION = "${await shellVersion(copy)}"`);
  });
});

/* ---------- Behaviour ---------- */

describe("the service worker", () => {
  afterEach(() => vi.useRealTimers());

  it("opens a stored page without asking the network", async () => {
    const { ask, lifecycle, network } = startWorker();
    await lifecycle("install");
    network.mockClear();
    expect(await textOf(ask("/", { navigate: true }))).toBe("network /");
    expect(await textOf(ask("/?cerca=1", { navigate: true }))).toBe("network /");
    expect(await textOf(ask("/app.js"))).toBe("network /app.js");
    expect(network).not.toHaveBeenCalled();
  });

  it("asks the network first on localhost, so edits show at the next reload", async () => {
    const { ask, lifecycle, network } = startWorker("localhost");
    await lifecycle("install");
    network.mockImplementation(async () => new Response("edited"));
    expect(await textOf(ask("/app.js"))).toBe("edited");
  });

  it("downloads the shell at addresses the CDN cannot have an old copy of", async () => {
    const { lifecycle, network } = startWorker();
    await lifecycle("install");
    expect(network.mock.calls.every(([request]) => request.url.endsWith("?v=test"))).toBe(true);
  });

  it("does not install half a shell", async () => {
    const { lifecycle, network } = startWorker();
    network.mockImplementation(async (request) => new Response("", { status: new URL(request.url).pathname === "/app.js" ? 503 : 200 }));
    await expect(lifecycle("install")).rejects.toThrow();
  });

  it("drops the caches of older versions but keeps the saved news", async () => {
    const { lifecycle, stores } = startWorker();
    for (const name of ["laurin-v4-shell", "laurin-shell-old", "laurin-data-1"]) stores.set(name, new FakeCache());
    await lifecycle("install");
    await lifecycle("activate");
    expect([...stores.keys()].sort()).toEqual(["laurin-data-1", "laurin-shell-test"]);
  });

  it("offline, shows the home page for a new town and the offline page for anything else", async () => {
    const { ask, lifecycle, network } = startWorker();
    await lifecycle("install");
    network.mockImplementation(offline);
    expect(await textOf(ask("/luogo/merano", { navigate: true }))).toBe("network /");
    expect(await textOf(ask("/unknown", { navigate: true }))).toBe("network /offline.html");
  });

  it("leaves images, logos and cron to the browser", () => {
    const { ask } = startWorker();
    for (const address of ["/api/images/1?w=640", "/api/logos/stol", "/api/cron/fetch", "/og.png"]) expect(ask(address)).toBeUndefined();
  });

  it("gives fresh news without marking them", async () => {
    const { ask, network } = startWorker();
    await ask("/api/articles");
    network.mockImplementation(async () => new Response("fresh"));
    const answer = await ask("/api/articles")!;
    expect(answer.headers.has("x-laurin-saved-at")).toBe(false);
    expect(await answer.text()).toBe("fresh");
  });

  it.each([
    ["offline", offline],
    ["with the server down", async () => new Response("", { status: 503 })],
  ])("%s, gives the saved news and says when they were saved", async (_case, failure) => {
    const { ask, network } = startWorker();
    await ask("/api/articles");
    network.mockImplementation(failure);
    const answer = await ask("/api/articles")!;
    expect(answer.headers.get("x-laurin-saved-at")).toBe("Wed, 30 Dec 2026 10:00:00 GMT");
    expect(await answer.text()).toBe("network /api/articles");
  });

  it("stops waiting for a network that never answers, when there is something saved", async () => {
    const { ask, network } = startWorker();
    await ask("/api/articles");
    vi.useFakeTimers();
    network.mockImplementation(never);
    const answer = ask("/api/articles")!;
    await vi.advanceTimersByTimeAsync(60_000);
    expect((await answer).headers.has("x-laurin-saved-at")).toBe(true);
  });
});
