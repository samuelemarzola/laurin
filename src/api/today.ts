import type { FastifyInstance } from "fastify";
import { config } from "../config.js";

/**
 * "Oggi in Alto Adige": the provincial weather bulletin and the provincial traffic centre's messages.
 * Both are CC0 open data of the Autonomous Province of Bolzano. Laurin fetches them server side and
 * caches them, so a visitor's browser never talks to a third party.
 */

type Bilingual = { it: string; de: string };

export interface TodayWeather {
  updatedAt: string;
  title: Bilingual;
  summary: Bilingual;
  cities: { name: Bilingual; code: string; label: Bilingual; min: number; max: number }[];
}

export type TrafficKind = "closure" | "snow" | "accident" | "queue" | "transport" | "info";

export interface TodayTraffic {
  updatedAt: string;
  items: { id: string; kind: TrafficKind; place: Bilingual; text: Bilingual; zone: Bilingual }[];
  roadworks: number;
}

export interface Today {
  weather: TodayWeather | null;
  traffic: TodayTraffic | null;
}

const WEATHER_URL = (language: "it" | "de") => `https://tourism.api.opendatahub.com/v1/Weather?language=${language}`;
const TRAFFIC_URL = (layer: string) =>
  `https://geoservices2.civis.bz.it/geoserver/pczs-Traffic/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=pczs-Traffic:TrafficReport-${layer}&outputFormat=application/json&count=300`;

const CACHE_MS = 15 * 60_000;
const MAX_TRAFFIC_ITEMS = 6;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": config.userAgent, Accept: "application/json" },
    signal: AbortSignal.timeout(config.fetchTimeoutMs),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return (await response.json()) as T;
}

/* ---------- Weather ---------- */

interface BulletinStation {
  Id: number;
  Date: string;
  CityName: string;
  WeatherCode: string;
  WeatherDesc: string;
  MinTemp: number;
  MaxTemp: number;
}

interface Bulletin {
  Date: string;
  Conditions: { Title: string; WeatherDesc: string }[];
  Stationdata: BulletinStation[];
}

/** The six district towns, today's row only (the bulletin also carries tomorrow's). */
function todaysStations(bulletin: Bulletin): BulletinStation[] {
  const firstDay = bulletin.Stationdata?.[0]?.Date.slice(0, 10);
  return (bulletin.Stationdata ?? []).filter((station) => station.Date.slice(0, 10) === firstDay);
}

export function shapeWeather(italian: Bulletin, german: Bulletin): TodayWeather | null {
  const it = italian.Conditions?.[0];
  const de = german.Conditions?.[0];
  if (!it || !de) return null;
  const germanStations = new Map(todaysStations(german).map((station) => [station.Id, station]));
  return {
    updatedAt: new Date(italian.Date).toISOString(),
    title: { it: it.Title.trim(), de: de.Title.trim() },
    summary: { it: it.WeatherDesc.trim(), de: de.WeatherDesc.trim() },
    cities: todaysStations(italian).map((station) => {
      const other = germanStations.get(station.Id);
      return {
        name: { it: station.CityName, de: other?.CityName ?? station.CityName },
        code: station.WeatherCode,
        label: { it: station.WeatherDesc, de: other?.WeatherDesc ?? station.WeatherDesc },
        min: station.MinTemp,
        max: station.MaxTemp,
      };
    }),
  };
}

/* ---------- Traffic ---------- */

interface TrafficProperties {
  MESSAGE_ID: string | number;
  BEGIN_DATE: string | null;
  END_DATE: string | null;
  MESSAGE_HEADER_I: string | null;
  MESSAGE_HEADER_D: string | null;
  MSG_LOCATION_I: string | null;
  MSG_LOCATION_D: string | null;
  MESSAGE_BODY_I: string | null;
  MESSAGE_BODY_D: string | null;
  TIPO_SUBCODE: string | null;
  MESSAGEGRAD_ID: string | number | null;
  ZONE_I: string | null;
  ZONE_D: string | null;
}

interface FeatureCollection {
  features: { properties: TrafficProperties }[];
}

const clean = (value: string | null | undefined): string => (value && value !== "None" ? value.replace(/\s+/g, " ").trim() : "");

function joinText(location: string | null, body: string | null): string {
  return [clean(location), clean(body)].filter(Boolean).join(" ");
}

function kindOf(subcode: string | null, text: string, fromTransportLayer: boolean): TrafficKind {
  if (fromTransportLayer) return "transport";
  const code = (subcode ?? "").toUpperCase();
  if (code.includes("SPERRE") || /\b(CHIUS[OAIE]|CHIUSURA|SPERRE|GESPERRT)\b/.test(text)) return "closure";
  if (code.includes("SCHNEE")) return "snow";
  if (code.includes("UNFALL")) return "accident";
  if (code.includes("STAU") || code.includes("VERKEHR")) return "queue";
  return "info";
}

/** In force today: already begun, and no end date or an end date from today on. */
function isCurrent(properties: TrafficProperties, today: string): boolean {
  const begin = clean(properties.BEGIN_DATE).slice(0, 10);
  const end = clean(properties.END_DATE).slice(0, 10);
  return (!begin || begin <= today) && (!end || end >= today);
}

export function shapeTraffic(current: FeatureCollection, transport: FeatureCollection, roadworks: FeatureCollection, now = new Date()): TodayTraffic {
  const today = now.toISOString().slice(0, 10);
  const pick = (collection: FeatureCollection, fromTransportLayer: boolean) =>
    (collection.features ?? [])
      .map((feature) => feature.properties)
      .filter((properties) => isCurrent(properties, today))
      .map((properties) => ({
        id: String(properties.MESSAGE_ID),
        kind: kindOf(properties.TIPO_SUBCODE, `${properties.MSG_LOCATION_I ?? ""} ${properties.MSG_LOCATION_D ?? ""}`, fromTransportLayer),
        severity: Number(properties.MESSAGEGRAD_ID ?? 9),
        begin: clean(properties.BEGIN_DATE),
        place: { it: clean(properties.MESSAGE_HEADER_I).replace(/:$/, ""), de: clean(properties.MESSAGE_HEADER_D).replace(/:$/, "") },
        text: { it: joinText(properties.MSG_LOCATION_I, properties.MESSAGE_BODY_I), de: joinText(properties.MSG_LOCATION_D, properties.MESSAGE_BODY_D) },
        zone: { it: clean(properties.ZONE_I), de: clean(properties.ZONE_D) },
      }))
      .filter((item) => item.text.it || item.text.de);

  // The traffic centre grades messages from 1 (most serious) up; then the newest first
  const seen = new Set<string>();
  const items = [...pick(current, false), ...pick(transport, true)]
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    })
    .sort((a, b) => a.severity - b.severity || b.begin.localeCompare(a.begin))
    .slice(0, MAX_TRAFFIC_ITEMS)
    .map(({ id, kind, place, text, zone }) => ({ id, kind, place, text, zone }));

  return {
    updatedAt: now.toISOString(),
    items,
    roadworks: (roadworks.features ?? []).filter((feature) => isCurrent(feature.properties, today)).length,
  };
}

/* ---------- Cache & route ---------- */

/** Keeps the last good value; refreshes after CACHE_MS, and a failed refresh keeps serving what it had. */
function cached<T>(load: () => Promise<T>, onError: (error: unknown) => void): () => Promise<T | null> {
  let value: T | null = null;
  let fetchedAt = 0;
  let pending: Promise<void> | null = null;
  return async () => {
    if (Date.now() - fetchedAt >= CACHE_MS && !pending) {
      pending = load()
        .then((loaded) => {
          value = loaded;
          fetchedAt = Date.now();
        })
        .catch((error: unknown) => {
          onError(error);
          // Try again in a minute rather than on every request
          fetchedAt = Date.now() - CACHE_MS + 60_000;
        })
        .finally(() => {
          pending = null;
        });
    }
    // The first visitor waits for the data; later ones get the cached copy while it refreshes
    if (pending && value === null) await pending;
    return value;
  };
}

export function registerTodayRoute(app: FastifyInstance): void {
  const weather = cached(
    async () => {
      const [italian, german] = await Promise.all([fetchJson<Bulletin>(WEATHER_URL("it")), fetchJson<Bulletin>(WEATHER_URL("de"))]);
      return shapeWeather(italian, german);
    },
    (error) => app.log.warn({ err: error }, "Weather bulletin unavailable"),
  );
  const traffic = cached(
    async () => {
      const [current, transport, roadworks] = await Promise.all([
        fetchJson<FeatureCollection>(TRAFFIC_URL("CurrentSituation")),
        fetchJson<FeatureCollection>(TRAFFIC_URL("PublicTransports")),
        fetchJson<FeatureCollection>(TRAFFIC_URL("RoadWorksAndLocks")),
      ]);
      return shapeTraffic(current, transport, roadworks);
    },
    (error) => app.log.warn({ err: error }, "Traffic report unavailable"),
  );

  app.get("/api/today", async (_request, reply): Promise<Today> => {
    const [weatherValue, trafficValue] = await Promise.all([weather(), traffic()]);
    reply.header("Cache-Control", "public, max-age=300");
    return { weather: weatherValue, traffic: trafficValue };
  });
}
