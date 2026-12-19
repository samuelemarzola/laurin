/* ============================================================
   Come funziona: the live behind-the-scenes page.
   Everything numeric on it comes from /api/stats at load time.
   ============================================================ */

import { mountInsights } from "./insights.js";

const LANGUAGES = ["it", "de", "lld"];
const SVG_NS = "http://www.w3.org/2000/svg";

const translations = {
  it: {
    languageNames: { it: "Italiano", de: "Tedesco", lld: "Ladino" },
    machineLead: (healthy, total) => `Ogni feed, in diretta: quando è stato controllato l'ultima volta e se ha risposto. In questo momento ${healthy} su ${total} sono in salute.`,
    every: (minutes) => (minutes >= 60 ? `ogni ${minutes / 60} ${minutes === 60 ? "ora" : "ore"}` : `ogni ${minutes} min`),
    checked: (label) => `controllato ${label}`,
    neverChecked: "in attesa del primo controllo",
    ok: "Risponde",
    failing: "Non risponde",
    method: { rss: "RSS", scraping: "Scraping" },
    hourLabel: (from, to) => `Dalle ${from} alle ${to}`,
    total: "Totale",
    hour: "Ora",
    peak: (count, clock) => `picco: ${count} alle ${clock}`,
    stories: (count) => `${count} ${count === 1 ? "notizia" : "notizie"}`,
  },
  de: {
    skip: "Zum Inhalt",
    back: "Zurück zu den Nachrichten",
    kicker: "Hinter den Kulissen",
    title: "So funktioniert Laurin",
    lead: "Alle paar Minuten schaut Laurin bei den Redaktionen Südtirols vorbei, sammelt die neuen Schlagzeilen, ordnet sie und bringt sie dir auf eine einzige Seite. Diese Seite erzählt wie, mit Zahlen direkt aus dem System, genau jetzt.",
    pipelineTitle: "Die Reise einer Meldung",
    pipelineLead: "Fünf Schritte, von der Redaktion bis zu deinem Bildschirm. Keiner davon schreibt eine Zeile um: Laurin ordnet, Journalismus machen andere.",
    step1Title: "Die Redaktionen",
    step1Text: "Zeitungen, Portale, Radio, TV und Agenturen: wer jeden Tag über Südtirol berichtet, auf Italienisch, Deutsch und Ladinisch.",
    step1Metric: "Redaktionen aus",
    step1Metric2: "Verlagsgruppen",
    step2Title: "Das Sammeln",
    step2Text: "Jedes Medium hat seinen Takt: Agenturen alle 15 Minuten, Wochenzeitungen alle zwei Stunden. Wo es einen RSS-Feed gibt, wird er gelesen, sonst die Seite selbst.",
    step2Metric: "RSS-Feeds und",
    step2Metric2: "direkt gelesene Seiten",
    step3Title: "Das Aufräumen",
    step3Text: "Jede Schlagzeile wird zu einem SHA-256-Fingerabdruck, damit derselbe Artikel nie zweimal hereinkommt. Regionale Quellen gehen durch einen Filter, der nur Südtirol behält, und die Sprache wird Titel für Titel erkannt.",
    step3Metric: "Meldungen in den letzten 24 Stunden",
    step4Title: "Die Themen",
    step4Text: "Die Rubrik des Mediums, die Adresse und die Wörter im Titel, auf Italienisch und Deutsch, bestimmen das Thema. Erzählen mehrere Redaktionen dieselbe Geschichte, stehen die Titel nebeneinander.",
    step4Metric: "Themen, von Chronik bis Italien und Welt",
    step5Title: "Du",
    step5Text: "Du klickst und liest auf der Seite derer, die die Meldung geschrieben haben. Laurin behält nur Titel, kurzen Auszug und Link, und löscht sie nach 7 Tagen.",
    step5Metric: "Klick bis zur Quelle",
    pulseTitle: "Der Puls der lokalen Information",
    pulseLead: "Für alle, die in Südtirol Journalismus machen, und für Neugierige: wie viele Meldungen erscheinen, wann, aus welchen Redaktionen, worüber und wo. Von Laurin gezählt, aus den Artikeln der letzten sieben Tage.",
    pulseChart: "Die letzten 24 Stunden, nach Sprache",
    pulseTable: "Daten als Tabelle zeigen",
    machineTitle: "Der Maschinenraum",
    careTitle: "Die Details, die man nicht sieht",
    care1Title: "Echter Datenschutz",
    care1Text: "Keine Tracking-Cookies, keine Werbung. Schriften und Skripte kommen von Laurin selbst, die Statistik ist anonym und die Logs speichern keine IP-Adressen.",
    care2Title: "Drei Sprachen, ein Ort",
    care2Text: "Italienisch, Deutsch und Ladinisch auf derselben Seite. Die Oberfläche spricht die Sprache deines Browsers, die Meldungen bleiben in ihrer.",
    care3Title: "Leicht",
    care3Text: "Kein Framework im Browser: die ganze Oberfläche wiegt komprimiert unter 80 KB. Die Bilder der Medien werden on the fly verkleinert und in WebP umgewandelt.",
    care4Title: "Für alle",
    care4Text: "Per Tastatur bedienbar, gut lesbar mit Screenreader, respektiert reduzierte Bewegung und hat ein helles und ein dunkles Design.",
    care5Title: "Auf der Seite der Redaktionen",
    care5Text: "Jeder Titel führt zur Quelle und jeder Klick wird pro Medium gezählt: die Zahl, die zeigt, was Laurin dem Lokaljournalismus zurückgibt.",
    care6Title: "Gebaut, um zu halten",
    care6Text: "TypeScript, automatische Tests für Sammeln, Themen und Planung, und ein System, das selbst merkt, wenn ein Feed nicht mehr antwortet.",
    stackLabel: "Technologien",
    signature: "Laurin ist ein unabhängiges Projekt, das den lokalen Nachrichten aus Südtirol mehr Raum geben will.",
    creditsBy: "Konzipiert und entwickelt von",
    portfolio: "Weitere Arbeiten ansehen",
    talk: "Ein Projekt im Kopf? Schreib mir",
    footerStatement: "Informier dich. Bild dir eine Meinung. Mach mit.",
    legalNav: "Rechtliche Hinweise",
    privacyLink: "Datenschutz",
    cookieLink: "Cookie-Richtlinie",
    legalLink: "Impressum",
    languageNames: { it: "Italienisch", de: "Deutsch", lld: "Ladinisch" },
    machineLead: (healthy, total) => `Jeder Feed, live: wann er zuletzt geprüft wurde und ob er geantwortet hat. Gerade sind ${healthy} von ${total} gesund.`,
    every: (minutes) => (minutes >= 60 ? `alle ${minutes / 60} Std.` : `alle ${minutes} Min.`),
    checked: (label) => `geprüft ${label}`,
    neverChecked: "wartet auf die erste Prüfung",
    ok: "Antwortet",
    failing: "Antwortet nicht",
    method: { rss: "RSS", scraping: "Scraping" },
    hourLabel: (from, to) => `Von ${from} bis ${to} Uhr`,
    total: "Gesamt",
    hour: "Stunde",
    peak: (count, clock) => `Spitze: ${count} um ${clock}`,
    stories: (count) => `${count} ${count === 1 ? "Meldung" : "Meldungen"}`,
  },
};

const uiLanguage = navigator.language?.toLowerCase().startsWith("de") ? "de" : "it";
const text = { ...translations.it, ...translations[uiLanguage] };
const locale = uiLanguage === "de" ? "de-IT" : "it-IT";
const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function applyTranslations() {
  document.documentElement.lang = uiLanguage;
  if (uiLanguage === "it") return;
  for (const element of document.querySelectorAll("[data-i18n]")) {
    const value = text[element.dataset.i18n];
    if (typeof value === "string") element.textContent = value;
  }
  for (const element of document.querySelectorAll("[data-i18n-aria]")) {
    const value = text[element.dataset.i18nAria];
    if (typeof value === "string") element.setAttribute("aria-label", value);
  }
}

/* ---------- Numbers ---------- */

/** Counts a number up from zero the first time it scrolls into view; with reduced motion it just appears. */
function countUp(element, value) {
  const format = (number) => new Intl.NumberFormat(locale).format(number);
  if (prefersReducedMotion.matches || !("IntersectionObserver" in window)) {
    element.textContent = format(value);
    return;
  }
  element.textContent = format(0);
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 1100);
      element.textContent = format(Math.round(value * (1 - (1 - t) ** 4)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  observer.observe(element);
}

function relativeTime(date) {
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (minutes < 60) return format.format(-Math.max(0, minutes), "minute");
  return format.format(-Math.round(minutes / 60), "hour");
}

/* ---------- Pipeline ---------- */

function fillPipeline(stats) {
  const values = {
    newsrooms: stats.newsrooms,
    groups: stats.publisherGroups,
    rss: stats.feeds.rss,
    scraping: stats.feeds.scraping,
    last24h: stats.articles.last24h,
  };
  for (const element of document.querySelectorAll("[data-metric]")) {
    countUp(element, values[element.dataset.metric] ?? 0);
  }
}

/** Steps light up one after the other as the list scrolls in. */
function revealPipeline() {
  const pipeline = document.getElementById("pipeline");
  if (prefersReducedMotion.matches || !("IntersectionObserver" in window)) {
    pipeline.classList.add("is-visible");
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      pipeline.classList.add("is-visible");
      observer.disconnect();
    },
    { threshold: 0.25 },
  );
  observer.observe(pipeline);
}

/* ---------- Pulse chart ---------- */

function svgElement(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

/** A column segment: 4px rounded data-end on top, square at the baseline. */
function columnPath(x, y, width, height, radius) {
  const r = Math.min(radius, height, width / 2);
  return `M${x} ${y + height} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + width - r} Q${x + width} ${y} ${x + width} ${y + r} V${y + height} Z`;
}

function niceMax(value) {
  if (value <= 10) return 10;
  const step = value <= 50 ? 10 : value <= 100 ? 20 : 50;
  return Math.ceil(value / step) * step;
}

function renderPulse(hourly) {
  const plot = document.getElementById("pulse-plot");
  const tooltip = document.getElementById("pulse-tooltip");
  const legend = document.getElementById("pulse-legend");
  const table = document.getElementById("pulse-table");

  const rows = hourly.map((bucket) => ({ ...bucket, date: new Date(bucket.hour), total: bucket.it + bucket.de + bucket.lld }));
  const max = niceMax(Math.max(...rows.map((row) => row.total), 1));
  const peak = rows.reduce((best, row) => (row.total > best.total ? row : best), rows[0]);

  // Legend: always present, the identity channel that doesn't depend on colour
  legend.replaceChildren(
    ...LANGUAGES.map((language) => {
      const item = document.createElement("span");
      item.className = "pulse__key";
      item.innerHTML = `<span class="pulse__swatch pulse__swatch--${language}" aria-hidden="true"></span>`;
      item.append(text.languageNames[language]);
      return item;
    }),
  );

  // Drawn at the plot's real width, so labels keep their size on a phone instead of shrinking with the chart
  const width = Math.max(288, Math.round(plot.clientWidth || 960));
  const narrow = width < 600;
  const height = narrow ? 220 : 300;
  const margin = { top: 28, right: 8, bottom: 30, left: 32 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const band = innerWidth / rows.length;
  const barWidth = Math.min(24, band - (narrow ? 3 : 6));
  const y = (value) => margin.top + innerHeight - (value / max) * innerHeight;

  const svg = svgElement("svg", { viewBox: `0 0 ${width} ${height}`, class: "pulse__svg", role: "img", "aria-label": `${document.getElementById("pulse-title").textContent}. ${text.peak(peak.total, clock.format(peak.date))}.` });

  // Recessive grid: hairlines at a quarter steps of the scale
  const grid = svgElement("g", { class: "pulse__grid" });
  for (let tick = 0; tick <= 4; tick += 1) {
    const value = (max / 4) * tick;
    const lineY = y(value);
    grid.append(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: lineY, y2: lineY }));
    const label = svgElement("text", { x: margin.left - 8, y: lineY + 4, "text-anchor": "end" });
    label.textContent = String(value);
    grid.append(label);
  }
  svg.append(grid);

  const columns = svgElement("g", { class: "pulse__columns" });
  rows.forEach((row, index) => {
    const x = margin.left + index * band + (band - barWidth) / 2;
    const group = svgElement("g", { class: "pulse__column", style: `--i: ${index}` });
    let base = y(0);
    const present = LANGUAGES.filter((language) => row[language] > 0);
    present.forEach((language, position) => {
      const segmentHeight = (row[language] / max) * innerHeight;
      const isTop = position === present.length - 1;
      // 2px surface gap between stacked segments
      const drawn = Math.max(segmentHeight - (position > 0 ? 2 : 0), 1);
      const top = base - segmentHeight;
      const path = svgElement("path", {
        d: isTop ? columnPath(x, top, barWidth, drawn, 4) : `M${x} ${top} h${barWidth} v${drawn} h${-barWidth} Z`,
        class: `pulse__segment pulse__segment--${language}`,
      });
      group.append(path);
      base -= segmentHeight;
    });
    // Hit target the whole band tall, wider than the mark
    const hit = svgElement("rect", { x: margin.left + index * band, y: margin.top, width: band, height: innerHeight, class: "pulse__hit", "data-index": index });
    group.append(hit);
    columns.append(group);

    if (row.date.getHours() % (narrow ? 6 : 3) === 0) {
      const label = svgElement("text", { x: x + barWidth / 2, y: height - 8, "text-anchor": "middle", class: "pulse__axis" });
      label.textContent = clock.format(row.date).replace(/:00$/, "");
      svg.append(label);
    }
  });
  svg.append(columns);
  svg.append(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: y(0), y2: y(0), class: "pulse__baseline" }));

  // Selective direct label: only the peak hour
  const peakIndex = rows.indexOf(peak);
  if (peak.total > 0) {
    // Near the edges the label runs inward from the column instead of centring on it
    const peakX = margin.left + peakIndex * band + (peakIndex < 3 ? (band - barWidth) / 2 : peakIndex > rows.length - 3 ? (band + barWidth) / 2 : band / 2);
    const label = svgElement("text", { x: peakX, y: y(peak.total) - 8, "text-anchor": peakIndex > rows.length - 3 ? "end" : peakIndex < 3 ? "start" : "middle", class: "pulse__peak" });
    label.textContent = text.peak(peak.total, clock.format(peak.date));
    svg.append(label);
  }

  plot.replaceChildren(svg);

  function showTooltip(index) {
    const row = rows[index];
    const end = new Date(row.date.getTime() + 3_600_000);
    tooltip.innerHTML = "";
    const title = document.createElement("p");
    title.className = "pulse__tooltip-title";
    title.textContent = text.hourLabel(clock.format(row.date), clock.format(end));
    tooltip.append(title);
    for (const language of LANGUAGES) {
      const line = document.createElement("p");
      line.className = "pulse__tooltip-row";
      line.innerHTML = `<span class="pulse__swatch pulse__swatch--${language}" aria-hidden="true"></span><span></span><strong></strong>`;
      line.children[1].textContent = text.languageNames[language];
      line.children[2].textContent = String(row[language]);
      tooltip.append(line);
    }
    const total = document.createElement("p");
    total.className = "pulse__tooltip-total";
    total.textContent = text.stories(row.total);
    tooltip.append(total);
    tooltip.hidden = false;

    const plotBox = plot.getBoundingClientRect();
    const share = (margin.left + index * band + band / 2) / width;
    const left = Math.min(Math.max(share * plotBox.width, 90), plotBox.width - 90);
    tooltip.style.left = `${left}px`;
    for (const column of columns.children) column.classList.toggle("is-dimmed", column !== columns.children[index]);
  }

  function hideTooltip() {
    tooltip.hidden = true;
    for (const column of columns.children) column.classList.remove("is-dimmed");
  }

  svg.addEventListener("pointermove", (event) => {
    const index = event.target.dataset?.index;
    if (index !== undefined) showTooltip(Number(index));
  });
  svg.addEventListener("pointerleave", hideTooltip);

  // Table view: the same numbers, for screen readers and anyone who prefers to read them
  const head = `<thead><tr><th scope="col">${text.hour}</th>${LANGUAGES.map((language) => `<th scope="col">${text.languageNames[language]}</th>`).join("")}<th scope="col">${text.total}</th></tr></thead>`;
  const body = rows.map((row) => `<tr><th scope="row">${clock.format(row.date)}</th>${LANGUAGES.map((language) => `<td>${row[language]}</td>`).join("")}<td>${row.total}</td></tr>`).join("");
  table.innerHTML = `${head}<tbody>${body}</tbody>`;

  // Columns rise from the baseline once, when the chart scrolls in
  const figure = document.getElementById("pulse");
  if (figure.dataset.observed) return;
  figure.dataset.observed = "true";
  if (prefersReducedMotion.matches || !("IntersectionObserver" in window)) {
    figure.classList.add("is-visible");
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      figure.classList.add("is-visible");
      observer.disconnect();
    },
    { threshold: 0.3 },
  );
  observer.observe(figure);
}

/* ---------- Machine room ---------- */

function renderMachine(stats) {
  document.getElementById("machine-lead").textContent = text.machineLead(stats.feeds.healthy, stats.feeds.active);
  const list = document.getElementById("machine");
  list.replaceChildren(
    ...stats.machineRoom.map((feed) => {
      const item = document.createElement("li");
      item.className = `machine__feed${feed.ok ? "" : " is-failing"}`;
      const name = document.createElement("p");
      name.className = "machine__name";
      name.translate = false;
      name.textContent = feed.source;
      const meta = document.createElement("p");
      meta.className = "machine__meta";
      meta.innerHTML = `<span class="lang-tag lang-tag--${feed.language}">${feed.language.toUpperCase()}</span><span></span>`;
      meta.lastChild.textContent = `${text.method[feed.method]} · ${text.every(feed.intervalMinutes)}`;
      const status = document.createElement("p");
      status.className = "machine__status";
      const when = feed.lastFetchedAt ? text.checked(relativeTime(new Date(feed.lastFetchedAt))) : text.neverChecked;
      status.innerHTML = `<span class="machine__dot" aria-hidden="true"></span><span class="machine__state"></span><span class="machine__when"></span>`;
      status.querySelector(".machine__state").textContent = feed.ok ? text.ok : text.failing;
      status.querySelector(".machine__when").textContent = when;
      item.append(name, meta, status);
      return item;
    }),
  );
}

/* ---------- Init ---------- */

async function init() {
  applyTranslations();
  revealPipeline();
  try {
    const response = await fetch("/api/stats", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const stats = await response.json();
    fillPipeline(stats);
    renderPulse(stats.hourly);
    // Redraw when the plot changes width (rotation, a resized window), not on every resize event
    let drawnWidth = document.getElementById("pulse-plot").clientWidth;
    let pending = 0;
    window.addEventListener("resize", () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        const current = document.getElementById("pulse-plot").clientWidth;
        if (Math.abs(current - drawnWidth) < 8) return;
        drawnWidth = current;
        renderPulse(stats.hourly);
      });
    });
    renderMachine(stats);
    mountInsights(document.getElementById("desk"), { language: uiLanguage });
  } catch {
    // Without live numbers the page still tells the story; the dashes stay
    document.querySelector(".how-pulse").hidden = true;
    document.querySelector(".how-machine").hidden = true;
  }
}

init();
