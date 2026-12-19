/* ============================================================
   Oggi in Alto Adige
   The provincial weather bulletin and the traffic centre's messages, from /api/today.
   Laurin's server fetches both, so the browser only ever talks to Laurin.
   ============================================================ */

import { currentSunPhase } from "./panorama.js";

const STRINGS = {
  it: {
    weather: "Meteo",
    roads: "Strade e mezzi pubblici",
    weatherSource: "Bollettino dell'Ufficio meteorologico provinciale.",
    weatherLink: "Previsioni complete",
    weatherUrl: "https://meteo.provincia.bz.it/",
    trafficSource: (count) => (count > 0 ? `In corso anche ${count} cantieri sulle strade della provincia.` : ""),
    trafficLink: "Tutte le notizie della Centrale viabilità",
    trafficUrl: "https://traffico.provincia.bz.it/",
    noNotices: "Nessuna segnalazione in corso sulle strade dell'Alto Adige.",
    kinds: { closure: "Chiusura", snow: "Neve", accident: "Incidente", queue: "Traffico", transport: "Mezzi pubblici", info: "Avviso" },
    range: (min, max) => `minima ${min}°, massima ${max}°`,
    min: "min",
    stripWeather: (city, label, min, max) => `Meteo a ${city} oggi: ${label}, massima ${max}°, minima ${min}°`,
  },
  de: {
    weather: "Wetter",
    roads: "Straßen und Öffis",
    weatherSource: "Wetterbericht des Landeswetterdienstes.",
    weatherLink: "Ganze Vorhersage",
    weatherUrl: "https://wetter.provinz.bz.it/",
    trafficSource: (count) => (count > 0 ? `Dazu laufen ${count} Baustellen auf den Straßen des Landes.` : ""),
    trafficLink: "Alle Meldungen der Landesverkehrszentrale",
    trafficUrl: "https://verkehr.provinz.bz.it/",
    noNotices: "Derzeit keine Meldungen auf Südtirols Straßen.",
    kinds: { closure: "Sperre", snow: "Schnee", accident: "Unfall", queue: "Verkehr", transport: "Öffentlicher Verkehr", info: "Hinweis" },
    range: (min, max) => `Tiefstwert ${min}°, Höchstwert ${max}°`,
    min: "min.",
    stripWeather: (city, label, min, max) => `Wetter in ${city} heute: ${label}, Höchstwert ${max}°, Tiefstwert ${min}°`,
  },
};

/* Lucide weather icons (ISC licence), drawn in the colour of the text around them */
const CLOUD_BASE = "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242";
const WEATHER_ICONS = {
  sun: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", "M12 2v2", "M12 20v2", "m4.93 4.93 1.41 1.41", "m17.66 17.66 1.41 1.41", "M2 12h2", "M20 12h2", "m6.34 17.66-1.41 1.41", "m19.07 4.93-1.41 1.41"],
  "cloud-sun": ["M12 2v2", "m4.93 4.93 1.41 1.41", "M20 12h2", "m19.07 4.93-1.41 1.41", "M15.947 12.65a4 4 0 0 0-5.925-4.128", "M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"],
  cloud: ["M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"],
  "cloud-rain": [CLOUD_BASE, "M16 14v6", "M8 14v6", "M12 16v6"],
  "cloud-snow": [CLOUD_BASE, "M8 15h.01", "M8 19h.01", "M12 17h.01", "M12 21h.01", "M16 15h.01", "M16 19h.01"],
  "cloud-fog": [CLOUD_BASE, "M16 17H7", "M17 21H9"],
  sunset: ["M12 9V3", "m15 6-3 3-3-3", "M16 17a4 4 0 0 0-8 0", "m19.07 9.93-1.41 1.41", "M2 17h2", "M20 17h2", "M22 21H2", "m4.93 9.93 1.41 1.41"],
};

/**
 * The bulletin's weather codes, read from its own descriptions:
 * a clear, b few clouds, c–e cloudy to overcast, f–k rain, l–s snow or sleet, t fog.
 */
function weatherIcon(code) {
  if (code === "a") return "sun";
  if (code === "b") return "cloud-sun";
  if ("cde".includes(code)) return "cloud";
  if ("fghijk".includes(code)) return "cloud-rain";
  if ("lmnopqrs".includes(code)) return "cloud-snow";
  if (code === "t") return "cloud-fog";
  return "cloud";
}

function iconSvg(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  for (const d of WEATHER_ICONS[name]) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sourceLine(note, label, url) {
  const line = element("p", "today__source");
  if (note) line.append(`${note} `);
  const link = element("a", "link", label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  line.append(link);
  return line;
}

function renderWeather(column, weather, language, strings) {
  column.replaceChildren(
    element("h3", "today__label", strings.weather),
    element("p", "today__headline", weather.title[language]),
    element("p", "today__summary", weather.summary[language]),
    sunLine(),
  );
  const cities = element("ul", "today__cities");
  for (const city of weather.cities) {
    const item = element("li", "today__city");
    const temperature = element("span", "today__temperature");
    temperature.setAttribute("aria-hidden", "true");
    temperature.append(element("span", "today__max", degrees(city.max)), element("span", "today__min", `${strings.min} ${degrees(city.min)}`));
    // The icon and the figures are for the eye; the hidden line says the same in words
    item.title = city.label[language];
    item.append(iconSvg(weatherIcon(city.code)), element("span", "today__city-name", city.name[language]), temperature, element("span", "visually-hidden", `: ${city.label[language]}, ${strings.range(city.min, city.max)}`));
    cities.append(item);
  }
  column.append(cities, sourceLine(strings.weatherSource, strings.weatherLink, strings.weatherUrl));
}

/** Sunrise, sunset and the enrosadira: computed by the panorama, which keeps the text current every minute. */
function sunLine() {
  const line = element("p", "today__sun");
  const text = element("span");
  text.dataset.sunPhase = "";
  text.textContent = currentSunPhase();
  line.append(iconSvg("sunset"), text);
  return line;
}

/** Degrees with a real minus sign. */
const degrees = (value) => `${String(value).replace("-", "\u2212")}°`;

/** Bolzano's line under the Rosengarten strip: icon, maximum and minimum, linking down to the full bulletin. */
function renderStripWeather(link, weather, language, strings) {
  const city = weather.cities.find((entry) => entry.name.it === "Bolzano") ?? weather.cities[0];
  if (!link || !city) return;
  const label = city.label[language];
  link.setAttribute("aria-label", strings.stripWeather(city.name[language], label, city.min, city.max));
  link.title = label;
  const figures = element("span", "panorama__temperature");
  figures.append(element("span", "panorama__max", degrees(city.max)), element("span", "panorama__min", degrees(city.min)));
  link.replaceChildren(iconSvg(weatherIcon(city.code)), element("span", "panorama__city", city.name[language]), figures);
  link.hidden = false;
}

function renderTraffic(column, traffic, language, strings) {
  column.replaceChildren(element("h3", "today__label", strings.roads));
  if (traffic.items.length === 0) {
    column.append(element("p", "today__summary", strings.noNotices));
  } else {
    const list = element("ul", "today__notices");
    for (const notice of traffic.items) {
      const item = element("li", "today__notice");
      const meta = element("p", "today__notice-meta");
      meta.append(element("span", "today__kind", strings.kinds[notice.kind] ?? strings.kinds.info));
      if (notice.zone[language]) meta.append(element("span", "today__zone", notice.zone[language]));
      item.append(meta, element("p", "today__place", notice.place[language]), element("p", "today__text", notice.text[language] || notice.text.it));
      list.append(item);
    }
    column.append(list);
  }
  column.append(sourceLine(strings.trafficSource(traffic.roadworks), strings.trafficLink, strings.trafficUrl));
}

/** Fills the "Oggi in Alto Adige" section; it stays hidden if neither source answered. */
export async function mountToday(section, { language = "it" } = {}) {
  const strings = STRINGS[language] ?? STRINGS.it;
  let today;
  try {
    const response = await fetch("/api/today", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    today = await response.json();
  } catch {
    return;
  }
  const weatherColumn = section.querySelector("#today-weather");
  const trafficColumn = section.querySelector("#today-traffic");
  weatherColumn.hidden = !today.weather;
  trafficColumn.hidden = !today.traffic;
  if (today.weather) {
    renderWeather(weatherColumn, today.weather, language, strings);
    renderStripWeather(document.querySelector(".panorama__weather"), today.weather, language, strings);
  }
  if (today.traffic) renderTraffic(trafficColumn, today.traffic, language, strings);
  section.hidden = !today.weather && !today.traffic;
}
