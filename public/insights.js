/* ============================================================
   Il battito: the data desk under the 24-hour chart.
   Figures, the week hour by hour, who publishes, what about and where, from /api/insights.
   Ink only: on this site colour means language, and none of these figures is about language.
   ============================================================ */

const STRINGS = {
  it: {
    figures: {
      last24h: ["Notizie nelle ultime 24 ore", (t) => `${t.last7d} negli ultimi 7 giorni`],
      sources: ["Testate attive nelle ultime 24 ore", (t) => `su ${t.sourcesTotal7d} nella settimana`],
      lag: ["Ritardo mediano", (_, lag) => (lag.p90 === null ? "" : `9 notizie su 10 arrivano entro ${duration(lag.p90, "it")}`)],
      images: ["Con una foto", (t) => `${t.withImage24h} notizie su ${t.last24h}`],
    },
    weekTitle: "La settimana, ora per ora",
    weekPeak: (day, from, to, count) => `L'ora più fitta: ${day} dalle ${from} alle ${to}, con ${count} notizie.`,
    weekScale: ["meno", "più"],
    today: "oggi",
    later: "ancora da venire",
    cell: (day, from, to, count) => `${day}, dalle ${from} alle ${to}: ${count} ${count === 1 ? "notizia" : "notizie"}`,
    sourcesTitle: "Chi pubblica",
    sourcesHead: ["Testata", "24 ore", "7 giorni", "Ritardo mediano"],
    topicsTitle: "Di cosa si parla oggi",
    placesTitle: "Dove succede",
    placesNote: "Comuni citati nei titoli, ultimi 7 giorni",
    wordsTitle: "Le parole del giorno",
    wordsNote: "Le più ricorrenti nei titoli delle ultime 24 ore",
    wordsLanguages: { it: "Italiano", de: "Tedesco" },
    topics: { cronaca: "Cronaca", politica: "Politica", economia: "Economia", sport: "Sport", cultura: "Cultura", societa: "Società", mondo: "Italia e mondo", none: "Senza tema" },
    method: (generated) =>
      `Come si conta: ogni numero viene dagli articoli che Laurin ha raccolto negli ultimi 7 giorni, con l'ora di pubblicazione indicata dalla redazione (ora di Bolzano). Il ritardo va dall'ora di pubblicazione al momento in cui Laurin legge la notizia: comprende l'intervallo con cui controlla ogni testata, da 15 minuti a 2 ore, quindi non misura la velocità di una redazione. I temi sono assegnati come in prima pagina. Aggiornato alle ${generated}.`,
    raw: "Dati grezzi in JSON",
    minutes: "min",
    hours: "h",
    none: "–",
  },
  de: {
    figures: {
      last24h: ["Meldungen in den letzten 24 Stunden", (t) => `${t.last7d} in den letzten 7 Tagen`],
      sources: ["Aktive Medien in den letzten 24 Stunden", (t) => `von ${t.sourcesTotal7d} in dieser Woche`],
      lag: ["Mittlere Verzögerung", (_, lag) => (lag.p90 === null ? "" : `9 von 10 Meldungen kommen in ${duration(lag.p90, "de")} an`)],
      images: ["Mit Foto", (t) => `${t.withImage24h} von ${t.last24h} Meldungen`],
    },
    weekTitle: "Die Woche, Stunde für Stunde",
    weekPeak: (day, from, to, count) => `Die dichteste Stunde: ${day} von ${from} bis ${to} Uhr, mit ${count} Meldungen.`,
    weekScale: ["weniger", "mehr"],
    today: "heute",
    later: "noch nicht",
    cell: (day, from, to, count) => `${day}, ${from}–${to} Uhr: ${count} ${count === 1 ? "Meldung" : "Meldungen"}`,
    sourcesTitle: "Wer veröffentlicht",
    sourcesHead: ["Medium", "24 Std.", "7 Tage", "Mittlere Verzögerung"],
    topicsTitle: "Worüber heute berichtet wird",
    placesTitle: "Wo es passiert",
    placesNote: "In Schlagzeilen genannte Gemeinden, letzte 7 Tage",
    wordsTitle: "Die Wörter des Tages",
    wordsNote: "Die häufigsten in den Schlagzeilen der letzten 24 Stunden",
    wordsLanguages: { it: "Italienisch", de: "Deutsch" },
    topics: { cronaca: "Chronik", politica: "Politik", economia: "Wirtschaft", sport: "Sport", cultura: "Kultur", societa: "Gesellschaft", mondo: "Italien und Welt", none: "Ohne Thema" },
    method: (generated) =>
      `So wird gezählt: Jede Zahl stammt aus den Artikeln, die Laurin in den letzten 7 Tagen gesammelt hat, mit der von der Redaktion angegebenen Uhrzeit (Bozner Zeit). Die Verzögerung reicht von der Veröffentlichung bis zu dem Moment, in dem Laurin die Meldung liest: Sie enthält den Abstand, in dem jedes Medium geprüft wird, von 15 Minuten bis 2 Stunden, und misst daher nicht die Geschwindigkeit einer Redaktion. Die Themen werden wie auf der Startseite zugeordnet. Stand: ${generated} Uhr.`,
    raw: "Rohdaten als JSON",
    minutes: "Min.",
    hours: "Std.",
    none: "–",
  },
};

function duration(minutes, language) {
  const strings = STRINGS[language];
  if (minutes < 60) return `${minutes} ${strings.minutes}`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} ${strings.hours} ${rest} ${strings.minutes}` : `${hours} ${strings.hours}`;
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

/* ---------- Key figures ---------- */

function renderFigures(list, insights, strings, language, format) {
  const { totals, lag } = insights;
  const values = {
    last24h: format(totals.last24h),
    sources: format(totals.sourcesActive24h),
    lag: lag.median === null ? strings.none : duration(lag.median, language),
    images: totals.last24h ? `${Math.round((totals.withImage24h / totals.last24h) * 100)}%` : strings.none,
  };
  const formattedTotals = { ...totals, last7d: format(totals.last7d) };
  list.replaceChildren(
    ...Object.entries(strings.figures).map(([key, [label, note]]) => {
      const item = element("div", "desk-figures__item");
      item.append(element("dt", "desk-figures__label", label), element("dd", "desk-figures__value", values[key]));
      const detail = note(formattedTotals, lag);
      if (detail) item.append(element("dd", "desk-figures__note", detail));
      return item;
    }),
  );
}

/* ---------- The week, hour by hour ---------- */

function renderWeek(root, peakLine, insights, strings, locale) {
  const dayName = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", timeZone: "UTC" });
  const longDay = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const hourLabel = (hour) => `${String(hour).padStart(2, "0")}:00`;
  const max = Math.max(1, ...insights.heatmap.flatMap((day) => day.hours));
  const lastDay = insights.heatmap.at(-1)?.day;
  // The hour it is now in Bolzano: later hours of today have not happened yet, they are not empty
  const currentHour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Rome" }).format(new Date(insights.generatedAt)));

  let peak = { count: -1 };
  const grid = element("div", "heatmap__grid");
  grid.setAttribute("role", "table");
  for (const { day, hours } of insights.heatmap) {
    const date = new Date(`${day}T00:00:00Z`);
    const row = element("div", "heatmap__row");
    row.setAttribute("role", "row");
    const label = element("span", "heatmap__day", day === lastDay ? strings.today : dayName.format(date));
    label.setAttribute("role", "rowheader");
    row.append(label);
    hours.forEach((count, hour) => {
      const cell = element("span", "heatmap__cell");
      cell.setAttribute("role", "cell");
      if (day === lastDay && hour > currentHour) {
        cell.dataset.level = "later";
        const later = `${longDay.format(date)}, ${hourLabel(hour)}: ${strings.later}`;
        cell.setAttribute("aria-label", later);
        cell.title = later;
        row.append(cell);
        return;
      }
      // Five steps of ink, from the paper up
      cell.dataset.level = count === 0 ? "0" : String(Math.max(1, Math.ceil((count / max) * 5)));
      const description = strings.cell(longDay.format(date), hourLabel(hour), hourLabel((hour + 1) % 24), count);
      cell.setAttribute("aria-label", description);
      cell.title = description;
      if (count > peak.count) peak = { count, day: longDay.format(date), hour };
      row.append(cell);
    });
    grid.append(row);
  }

  const axis = element("div", "heatmap__axis");
  axis.setAttribute("aria-hidden", "true");
  axis.append(element("span"));
  for (let hour = 0; hour < 24; hour += 1) axis.append(element("span", "", hour % 3 === 0 ? String(hour) : ""));

  const scale = element("p", "heatmap__scale");
  scale.setAttribute("aria-hidden", "true");
  scale.append(element("span", "", strings.weekScale[0]));
  for (let level = 0; level <= 5; level += 1) {
    const swatch = element("span", "heatmap__cell");
    swatch.dataset.level = String(level);
    scale.append(swatch);
  }
  scale.append(element("span", "", strings.weekScale[1]));

  root.replaceChildren(grid, axis, scale);
  if (peak.count > 0) peakLine.textContent = strings.weekPeak(peak.day, hourLabel(peak.hour), hourLabel((peak.hour + 1) % 24), peak.count);
}

/* ---------- Ranked lists ---------- */

function renderSources(table, insights, strings, language, format) {
  const max = Math.max(1, ...insights.sources.map((source) => source.last7d));
  const head = element("thead");
  const headRow = element("tr");
  strings.sourcesHead.forEach((label, index) => {
    const cell = element("th", index === 0 ? "" : "is-number", label);
    cell.scope = "col";
    headRow.append(cell);
  });
  head.append(headRow);

  const body = element("tbody");
  for (const source of insights.sources) {
    const row = element("tr");
    const name = element("th", "desk-table__name");
    name.scope = "row";
    name.translate = false;
    name.append(element("span", "", source.name));
    for (const language of source.languages) name.append(element("span", `lang-tag lang-tag--${language}`, language.toUpperCase()));
    const week = element("td", "is-number desk-table__week");
    const bar = element("span", "desk-bar");
    bar.style.setProperty("--share", (source.last7d / max).toFixed(3));
    bar.setAttribute("aria-hidden", "true");
    const inner = element("span", "desk-table__week-inner");
    inner.append(bar, element("span", "", format(source.last7d)));
    week.append(inner);
    row.append(
      name,
      element("td", "is-number", format(source.last24h)),
      week,
      element("td", "is-number desk-table__lag", source.medianLag === null ? strings.none : duration(source.medianLag, language)),
    );
    body.append(row);
  }
  table.replaceChildren(head, body);
}

function rankedList(list, items, format) {
  const max = Math.max(1, ...items.map((item) => item.count));
  list.replaceChildren(
    ...items.map((item) => {
      const row = element("li", item.muted ? "desk-rank__item is-remainder" : "desk-rank__item");
      const bar = element("span", "desk-bar");
      bar.style.setProperty("--share", (item.count / max).toFixed(3));
      bar.setAttribute("aria-hidden", "true");
      row.append(element("span", "desk-rank__label", item.label), element("span", "desk-rank__count", format(item.count)), bar);
      return row;
    }),
  );
}

function renderWords(root, insights, strings, format) {
  root.replaceChildren(
    ...["it", "de"].map((language) => {
      const column = element("div", "desk-words__column");
      column.append(element("p", "desk-words__language", strings.wordsLanguages[language]));
      const list = element("ol", "desk-words__list");
      list.lang = language;
      for (const { word, count } of insights.words[language]) {
        const item = element("li", "desk-words__item");
        item.append(element("span", "desk-words__word", word), element("span", "desk-words__count", format(count)));
        list.append(item);
      }
      column.append(list);
      return column;
    }),
  );
}

/* ---------- Mount ---------- */

/** Fills the data desk; returns false when the numbers are not available, so the caller can hide it. */
export async function mountInsights(root, { language = "it" } = {}) {
  const strings = STRINGS[language] ?? STRINGS.it;
  const locale = language === "de" ? "de-IT" : "it-IT";
  const number = new Intl.NumberFormat(locale, { useGrouping: "always" });
  const format = (value) => number.format(value);
  let insights;
  try {
    const response = await fetch("/api/insights", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    insights = await response.json();
  } catch {
    return false;
  }

  for (const label of root.querySelectorAll("[data-desk-label]")) label.textContent = strings[label.dataset.deskLabel];
  const byId = (id) => root.querySelector(`#${id}`);
  renderFigures(byId("desk-figures"), insights, strings, language, format);
  renderWeek(byId("heatmap"), byId("heatmap-peak"), insights, strings, locale);
  renderSources(byId("desk-sources"), insights, strings, language, format);
  rankedList(
    byId("desk-topics"),
    // Untagged stories go last: they are a remainder, not a topic
    [...insights.topics.filter((topic) => topic.count > 0 && topic.topic !== "none"), ...insights.topics.filter((topic) => topic.count > 0 && topic.topic === "none")].map((topic) => ({ label: strings.topics[topic.topic] ?? topic.topic, count: topic.count, muted: topic.topic === "none" })),
    format,
  );
  rankedList(byId("desk-places"), insights.places.map((place) => ({ label: place.name, count: place.count })), format);
  renderWords(byId("desk-words"), insights, strings, format);

  const generated = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(insights.generatedAt));
  const method = byId("desk-method");
  method.textContent = `${strings.method(generated)} `;
  const raw = element("a", "link", strings.raw);
  raw.href = "/api/insights";
  method.append(raw);

  for (const node of root.querySelectorAll("[data-desk]")) node.hidden = false;
  return true;
}
