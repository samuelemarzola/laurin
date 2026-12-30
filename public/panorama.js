/* ============================================================
   Il Catinaccio sotto la testata
   The masthead and the strip are one piece of the real sky over Bolzano, down to the
   Rosengarten's ridge line: blue by day, pink in the enrosadira, stars at night.
   Laurin's name stands in that sky, behind his rose garden, as in the legend.
   The colour follows the clock only; one sentence tells what the mountain is doing.
   ============================================================ */

import { SKY_KEY } from "./storage-keys.js";

const BOLZANO = { lat: 46.4983, lon: 11.3548 };
const RAD = Math.PI / 180;
const DAY_MINUTES = 24 * 60;
const SVG_NS = "http://www.w3.org/2000/svg";

// Read before the page rewrites its own address: `?ora=HH:MM` pins the clock (handy to show the enrosadira at noon)
const PINNED = new URLSearchParams(location.search).get("ora")?.match(/^(\d{1,2}):(\d{2})$/) ?? null;

const STRINGS = {
  it: {
    how: "Come funziona",
    why: "Il motivo",
    newsrooms: "Le redazioni",
    phase: {
      night: (sunrise) => `Notte sul Catinaccio. Il sole torna alle ${sunrise}`,
      dawn: () => "Alba: il sole sorge dietro il Catinaccio. Il rosa tocca a stasera",
      day: (sunset) => `Tramonto a Bolzano alle ${sunset}, poi arriva l'enrosadira`,
      enrosadira: () => "Enrosadira: in questo momento il Catinaccio è rosa",
      dusk: (sunrise) => `L'ora blu. Domani il sole sorge alle ${sunrise}`,
    },
  },
  de: {
    how: "So funktioniert's",
    why: "Der Grund",
    newsrooms: "Die Redaktionen",
    phase: {
      night: (sunrise) => `Nacht am Rosengarten. Sonnenaufgang um ${sunrise}`,
      dawn: () => "Sonnenaufgang hinter dem Rosengarten. Das Glühen kommt heute Abend",
      day: (sunset) => `Sonnenuntergang in Bozen um ${sunset}, dann kommt das Alpenglühen`,
      enrosadira: () => "Alpenglühen: Der Rosengarten leuchtet gerade rosa",
      dusk: (sunrise) => `Blaue Stunde. Morgen geht die Sonne um ${sunrise} auf`,
    },
  },
};

/* ---------- The sun over Bolzano ---------- */

/** Solar altitude in degrees (NOAA low-precision formulae, well within a degree). */
export function sunAltitude(date, { lat, lon } = BOLZANO) {
  const d = (date.getTime() - 946_728_000_000) / 86_400_000;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD;
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = 18.697374558 + 24.06570982441908 * d;
  const hourAngle = (gmst * 15 + lon - ra) * RAD;
  const altitude = Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(hourAngle));
  return altitude / RAD;
}

function startOfDay(date) {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
}

/** Sunrise and sunset of the given day: the minutes when the sun's upper limb crosses the horizon. */
export function sunTimes(date) {
  const midnight = startOfDay(date).getTime();
  let sunrise = null;
  let sunset = null;
  let previous = sunAltitude(new Date(midnight));
  for (let minute = 1; minute <= DAY_MINUTES; minute += 1) {
    const at = new Date(midnight + minute * 60_000);
    const altitude = sunAltitude(at);
    if (previous < -0.833 && altitude >= -0.833) sunrise ??= at;
    if (previous >= -0.833 && altitude < -0.833) sunset ??= at;
    previous = altitude;
  }
  return { day: startOfDay(date).toDateString(), sunrise, sunset };
}

/**
 * What the mountain is doing. The Rosengarten stands east of Bolzano: its walls catch the
 * evening light, while in the morning the sun rises behind them.
 */
export function phaseOf(altitude, isMorning) {
  if (altitude < -6) return isMorning ? "night" : "dusk";
  if (altitude < 3.5) return isMorning ? "dawn" : "enrosadira";
  return "day";
}

/* ---------- Colour ---------- */

const hexToRgb = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
const rgbToHex = (rgb) => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
const mix = (from, to, amount) => rgbToHex(hexToRgb(from).map((value, index) => value + (hexToRgb(to)[index] - value) * amount));
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = (edge0, edge1, value) => {
  const t = clamp((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/** Sky colour high up and at the horizon, keyed by solar altitude: night, blue hour, the pink minutes, golden hour, day. */
const SKY = [
  { altitude: -14, high: "#070A1A", horizon: "#141A33" },
  { altitude: -7, high: "#141C3F", horizon: "#3A3868" },
  { altitude: -2.5, high: "#2E3A6E", horizon: "#E98AA8" },
  { altitude: 1, high: "#5A6FAE", horizon: "#FFB08A" },
  { altitude: 6, high: "#6F9BDB", horizon: "#FFD9A8" },
  { altitude: 14, high: "#5D9BE6", horizon: "#CFE4F4" },
];

function skyAt(altitude) {
  if (altitude <= SKY[0].altitude) return SKY[0];
  for (let index = 1; index < SKY.length; index += 1) {
    const upper = SKY[index];
    if (altitude <= upper.altitude) {
      const lower = SKY[index - 1];
      const t = (altitude - lower.altitude) / (upper.altitude - lower.altitude);
      return { high: mix(lower.high, upper.high, t), horizon: mix(lower.horizon, upper.horizon, t) };
    }
  }
  return SKY.at(-1);
}

/* ---------- Drawing ---------- */

// The real skyline seen from Bolzano: Schlern, Rosengarten, Latemar, left to right.
// Computed from the EU-DEM 25 m terrain model (OpenTopoData): for every compass direction between 60 and 135 deg,
// the highest elevation angle of the terrain 12 to 35 km away (curvature and refraction included).
// Nearer hills are left out on purpose, as panoramic plates do, so the three massifs read clearly.
// Positions are true; heights are exaggerated 2.5x so a 1000 m wall 21 km away is visible in the strip.
const RIDGE =
  "M-1000 220 L-1000 156 L-900 150 L-800 158 L-580.7 182 L-377.3 182 L-366.6 180.9 L-348.7 172.3 L-330.9 173.3 L-320.2 171.5 L-309.4 171.1 L-284.5 172.1 L-241.6 175.6 L-202.4 182 L-163.1 182 L-148.8 179.8 L-145.3 178.6 L-127.4 168.2 L-120.3 161 L-109.6 131.4 L-106 124.7 L-102.4 119.7 L-88.2 112.1 L-84.6 106.8 L-81 99.9 L-77.5 77 L-73.9 72.3 L-70.3 75.9 L-66.8 73.9 L-56.1 62.5 L-45.3 56.6 L-38.2 54.1 L-31.1 53.5 L-20.4 57.7 L-16.8 58.3 L-9.7 56.4 L-2.5 51.4 L4.6 49.7 L40.3 58.3 L47.4 61.9 L58.2 62.5 L61.7 64 L76 75.2 L90.3 81.2 L93.8 84.3 L97.4 89.1 L108.1 109.9 L111.7 113.7 L126 119.6 L136.7 125.5 L150.9 135.3 L154.5 132.9 L161.7 124.1 L168.8 118.9 L175.9 110.8 L190.2 103.5 L197.3 95.6 L200.9 95.3 L204.5 92.6 L208.1 87.5 L211.6 85.9 L215.2 86.7 L222.3 92.5 L236.6 108.7 L258 137.7 L261.6 138.6 L268.7 131.1 L279.4 126.9 L283 122.4 L286.6 114.3 L290.1 110.4 L300.8 124.1 L304.4 130.1 L308 132.6 L311.6 128.9 L315.1 128.3 L322.3 135.4 L325.8 136.2 L329.4 131.9 L333 129.7 L336.5 129.1 L340.1 133.5 L343.7 135.8 L347.2 135.6 L354.4 132.3 L361.5 127 L365.1 126.5 L372.2 128.1 L382.9 140.9 L390.1 133.6 L393.6 133.5 L400.8 141.6 L404.3 138.5 L407.9 140.8 L411.5 140 L432.9 100.2 L436.5 95.7 L440 96 L447.2 101.3 L454.3 104.9 L461.4 121.3 L479.3 150.7 L482.9 153.2 L490 154.6 L497.1 154.2 L504.3 152.4 L507.8 149.6 L518.6 147.8 L525.7 144.4 L532.8 147.4 L536.4 147.1 L540 148.1 L543.5 146.3 L550.7 132.2 L557.8 125.6 L564.9 124.9 L572.1 118.7 L575.7 120.4 L586.4 132.2 L593.5 147 L600.6 142.7 L622.1 143 L625.6 144.1 L629.2 148.4 L632.8 156.4 L636.3 160.5 L647 162.9 L661.3 159.7 L668.4 149.8 L672 147 L679.2 143.8 L686.3 142.7 L697 143.4 L700.6 145.4 L707.7 152.6 L714.8 150.6 L722 150.9 L732.7 148.8 L736.3 149 L743.4 151.5 L757.7 159.2 L775.5 160.7 L789.8 163.9 L807.6 161.5 L814.8 162.1 L825.5 166 L832.6 166.5 L886.2 165.1 L907.6 162.5 L925.4 163.2 L939.7 165.2 L946.8 163.6 L954 159.5 L957.5 150.8 L961.1 145.6 L964.7 143.3 L968.2 142.5 L971.8 137.9 L975.4 137.4 L978.9 139.4 L986.1 129.5 L989.7 126.2 L993.2 124.9 L996.8 128.4 L1007.5 145.1 L1011.1 138 L1014.6 126.2 L1018.2 122.9 L1025.3 122.5 L1032.5 117.4 L1036.1 117.6 L1039.6 121.3 L1043.2 120.9 L1046.8 124.9 L1050.3 132 L1053.9 135.2 L1064.6 129.6 L1068.2 129.1 L1082.4 123.7 L1089.6 126.3 L1096.7 134.4 L1103.9 136.2 L1111 140.4 L1114.6 141.3 L1118.1 139.8 L1121.7 135.9 L1132.4 117.3 L1136 115.1 L1139.6 116.5 L1146.7 129.1 L1153.8 136.7 L1157.4 139.1 L1164.5 136.6 L1168.1 138.2 L1171.7 142.3 L1178.8 141.8 L1182.4 144.5 L1193.1 160.2 L1203.8 163.1 L1500 150 L1560 132 L1630 142 L1700 126 L1770 138 L1840 132 L1910 150 L1980 140 L2060 156 L2160 150 L2160 220 Z";

const STARS = Array.from({ length: 92 }, (_, index) => ({
  // Deterministic scatter, so the sky is the same every visit; kept low, where the sky is dark enough
  x: -720 + ((index * 337.7) % 2880),
  y: 40 + ((index * 53.3) % 90),
  r: index % 7 === 0 ? 1.4 : 0.9,
}));

function svgElement(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

// A gentler, farther ridge behind the name: aerial perspective gives the strip its depth
const FAR_RIDGE =
  "M-720 280 L-720 180 L-600 190 L-480 170 L-360 184 L-240 166 L-120 182 L0 196 L70 184 L150 192 L236 168 L318 178 L404 156 L490 170 L574 150 L660 162 L742 142 L826 156 L912 138 L996 152 L1084 134 L1170 150 L1252 140 L1344 160 L1440 152 L1530 140 L1640 158 L1760 144 L1880 162 L2000 150 L2160 166 L2160 280 Z";

// Both layers share one frame, sized by the strip's height and centred: the mountain keeps its proportions,
// and the name, which follows the page's column, always lands on the same low stretch of the ridge.
// The ridges run on past the frame, to fill screens wider than it.
const FRAME = { viewBox: "0 0 1440 280", preserveAspectRatio: "xMidYMax meet", "aria-hidden": "true", focusable: "false" };

function buildScene() {
  const back = svgElement("svg", { ...FRAME, class: "panorama__layer panorama__layer--back" });
  const stars = svgElement("g", { class: "panorama__stars" });
  for (const star of STARS) stars.append(svgElement("circle", { cx: star.x.toFixed(1), cy: star.y.toFixed(1), r: star.r }));
  const far = svgElement("path", { d: FAR_RIDGE, class: "panorama__far" });
  back.append(stars, far);

  // The Rosengarten itself stands in front of the name
  const front = svgElement("svg", { ...FRAME, class: "panorama__layer panorama__layer--front" });
  front.append(svgElement("path", { d: RIDGE, class: "panorama__ridge" }));
  return { back, front, stars, far };
}

const INK = "#111110";
const LIGHT = "#F3F0E8";

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Dark ink or light paper, whichever reads better on the given sky. */
function inkOn(background) {
  const l = luminance(background);
  return (1.05 / (l + 0.05)) >= ((l + 0.05) / (luminance(INK) + 0.05)) ? LIGHT : INK;
}

/**
 * Gives the page its sky, and keeps it for the session: coming back to the home page, index.html paints it from
 * the first frame. Without it the top of the screen started from the default blue and faded to the real sky.
 */
function applySky(sky) {
  const root = document.documentElement;
  for (const [name, color] of Object.entries(sky.colors)) root.style.setProperty(name, color);
  root.dataset.sky = sky.tone;
  try {
    sessionStorage.setItem(SKY_KEY, JSON.stringify(sky));
  } catch {
    // Storage unavailable: the next visit fades in from the default blue
  }
}

function paint(scene, date) {
  const altitude = sunAltitude(date);
  const { high, horizon } = skyAt(altitude);
  // One sky from the top of the masthead down to the ridge: zenith, then the upper sky leaning toward the horizon
  const upper = mix(high, horizon, 0.35);
  const barInk = inkOn(high);
  applySky({
    tone: barInk === LIGHT ? "dark" : "light",
    colors: {
      "--sky-zenith": high,
      "--sky-high": upper,
      "--sky-horizon": horizon,
      // The name and the date take the ink that reads on the sky right behind them
      "--sky-ink": inkOn(mix(upper, horizon, 0.3)),
      "--sky-ink-date": inkOn(mix(high, upper, 0.6)),
      // The masthead sits on the zenith: it needs to know whether that sky is dark, for its rings and active pill
      "--sky-ink-bar": barInk,
    },
  });
  // Distant rock: the sky near the horizon, a touch denser
  scene.far.style.fill = mix(mix(upper, horizon, 0.6), "#1B2140", 0.22);
  scene.stars.style.opacity = smooth(-5, -11, altitude).toFixed(3);
  return altitude;
}

/* ---------- Mount ---------- */

/** Builds the strip inside `root` and keeps it on the clock, minute by minute. */
/**
 * The sun line ("Tramonto a Bolzano alle 16:30, poi arriva l'enrosadira"), refreshed every minute by the panorama.
 * It is shown by the weather column (today.js): any element with data-sun-phase receives it, so the two modules
 * share an attribute, not a reference to each other.
 */
let sunPhase = "";

export function currentSunPhase() {
  return sunPhase;
}

export function mountPanorama(root, { language = "it" } = {}) {
  const strings = STRINGS[language] ?? STRINGS.it;
  const locale = language === "de" ? "de-IT" : "it-IT";
  const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  // The date in both of the province's main languages, the reader's first
  const dateFormats = (language === "de" ? ["de-IT", "it-IT"] : ["it-IT", "de-IT"]).map(
    (tag) => new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "long" }),
  );
  const capitalise = (text) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

  const now = () => {
    const date = new Date();
    if (PINNED) date.setHours(Number(PINNED[1]), Number(PINNED[2]), 0, 0);
    return date;
  };

  const scene = buildScene();
  const sceneWrap = document.createElement("div");
  sceneWrap.className = "panorama__scene";
  // The page's h1 stays in the masthead; this is the same name, set large for the eye
  const title = document.createElement("div");
  title.className = "wrap panorama__title";
  title.setAttribute("aria-hidden", "true");
  title.innerHTML = `<p class="panorama__date"></p><p class="panorama__name" translate="no">laurin</p>`;
  const dateLine = title.querySelector(".panorama__date");
  // On wider screens the date sits in the masthead's left slot, on one line with the controls, until the name takes it back
  const mastheadInner = document.querySelector(".masthead:has(+ .panorama) .masthead__inner");
  const mastheadDate = document.createElement("p");
  mastheadDate.className = "masthead__date";
  mastheadDate.setAttribute("aria-hidden", "true");
  mastheadInner?.querySelector(".masthead__title")?.after(mastheadDate);
  sceneWrap.append(scene.back, title, scene.front);

  const line = document.createElement("div");
  line.className = "wrap panorama__line";
  line.innerHTML = `
    <div class="panorama__aside">
      <a class="panorama__weather" href="#today" hidden></a>
      <a class="panorama__how panorama__how--newsrooms" href="/redazioni.html"><span></span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>
      <a class="panorama__how panorama__how--about" href="/come-funziona.html"><span></span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>
      <a class="panorama__how panorama__how--why" href="#newsrooms"><span></span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>
    </div>`;
  line.querySelector(".panorama__how--newsrooms span").textContent = strings.newsrooms;
  line.querySelector(".panorama__how--about span").textContent = strings.how;
  // "Il motivo" lives here with the other two ways out, so the intro takes one line less above the news
  line.querySelector(".panorama__how--why span").textContent = strings.why;

  root.replaceChildren(sceneWrap, line);

  let today = sunTimes(now());
  function render() {
    const date = now();
    if (startOfDay(date).toDateString() !== today.day) today = sunTimes(date);
    const altitude = paint(scene, date);
    dateLine.textContent = dateFormats.map((format) => capitalise(format.format(date))).join(" / ");
    mastheadDate.textContent = dateLine.textContent;
    const phase = phaseOf(altitude, date.getHours() < 12);
    const sunrise = today.sunrise ? clock.format(today.sunrise) : "–";
    const sunset = today.sunset ? clock.format(today.sunset) : "–";
    sunPhase = strings.phase[phase](phase === "day" ? sunset : sunrise);
    for (const target of document.querySelectorAll("[data-sun-phase]")) target.textContent = sunPhase;
    root.dataset.phase = phase;
  }

  render();
  setInterval(render, 60_000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) render();
  });

}
