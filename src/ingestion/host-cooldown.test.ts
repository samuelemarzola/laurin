import { afterEach, describe, expect, it, vi } from "vitest";
import { HostCooldown, politeFetch } from "./host-cooldown.js";
import { fetchText } from "./http.js";

const now = Date.parse("2026-12-30T12:00:00Z");
const HOUR = 60 * 60_000;
const FEED = "https://news.example/feed/";
const PHOTO = "https://news.example/photo.jpg";

const refusal = (retryAfter?: string) =>
  new Response("", { status: 429, headers: retryAfter ? { "Retry-After": retryAfter } : {} });

afterEach(() => vi.unstubAllGlobals());

describe("HostCooldown", () => {
  it("pauses the whole host after a 429, and only that host", () => {
    const cooldown = new HostCooldown();
    cooldown.record(FEED, refusal(), now);
    expect(cooldown.isPaused(PHOTO, now + 5 * HOUR)).toBe(true);
    expect(cooldown.isPaused(PHOTO, now + 6 * HOUR)).toBe(false);
    expect(cooldown.isPaused("https://other.example/photo.jpg", now)).toBe(false);
  });

  it("follows Retry-After, as seconds or as a date, up to a day", () => {
    const cooldown = new HostCooldown();
    for (const value of ["3600", "Wed, 30 Dec 2026 13:00:00 GMT"]) {
      cooldown.record(FEED, refusal(value), now);
      expect(cooldown.isPaused(PHOTO, now + HOUR - 1)).toBe(true);
      expect(cooldown.isPaused(PHOTO, now + HOUR)).toBe(false);
    }
    cooldown.record(FEED, refusal("9999999"), now);
    expect(cooldown.isPaused(PHOTO, now + 24 * HOUR)).toBe(false);
  });

  it("uses the default pause when Retry-After makes no sense", () => {
    const cooldown = new HostCooldown();
    cooldown.record(FEED, refusal("soon"), now);
    expect(cooldown.isPaused(PHOTO, now + 5 * HOUR)).toBe(true);
  });

  it("reopens on success but not on other errors", () => {
    const cooldown = new HostCooldown();
    cooldown.record(FEED, refusal(), now);
    cooldown.record(FEED, new Response("", { status: 500 }), now);
    expect(cooldown.isPaused(PHOTO, now)).toBe(true);
    cooldown.record(FEED, new Response("ok"), now);
    expect(cooldown.isPaused(PHOTO, now)).toBe(false);
  });
});

describe("requests to a host that answered 429", () => {
  it("stops photo requests, while a feed read still goes through and reopens the host", async () => {
    const network = vi.fn<typeof fetch>().mockResolvedValueOnce(refusal());
    vi.stubGlobal("fetch", network);

    await expect(fetchText(FEED)).rejects.toThrow("HTTP 429");
    await expect(politeFetch(PHOTO, {})).rejects.toThrow("paused");
    expect(network).toHaveBeenCalledTimes(1);

    network.mockImplementation(async () => new Response("ok"));
    await expect(fetchText(FEED)).resolves.toBe("ok");
    await expect(politeFetch(PHOTO, {})).resolves.toHaveProperty("status", 200);
    expect(network).toHaveBeenCalledTimes(3);
  });
});
