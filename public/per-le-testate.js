/* ============================================================
   Per le redazioni / Für Redaktionen
   A static page: the Italian text is in the HTML, this script only swaps in German for readers whose
   browser speaks it, the same rule as every other page (come-funziona.js, redazioni.js).
   ============================================================ */

const GERMAN = {
  skip: "Zum Inhalt",
  back: "Zurück zu den Nachrichten",
  title: "Für Redaktionen",
  lead: "Laurin sammelt die Titel der Südtiroler Medien und bringt Leserinnen und Leser auf deren Seiten. Hier steht, was Laurin nimmt, was es zurückgibt und wie jede Redaktion ihre eigenen Regeln festlegt.",
  dealTake: "Nimmt",
  dealTakeWhat: "Titel, 280 Zeichen, Link",
  dealGive: "Gibt zurück",
  dealGiveWhat: "die Leser, einen Klick entfernt",
  dealKeep: "Behält",
  dealKeepWhat: "7 Tage, dann gelöscht",
  takeTitle: "Was Laurin nimmt",
  takeLead: "Was nötig ist, um zu verstehen, worum es in einem Artikel geht, und nicht mehr. Der Rest bleibt auf der Seite des Mediums.",
  take1Title: "Der Titel und ein paar Zeilen",
  take1Text: "Der Titel, höchstens 280 Zeichen des Auszugs, den das Medium selbst in den Feed stellt, das Datum und der Link. Nie der Text des Artikels.",
  take2Title: "Nur, was öffentlich ist",
  take2Text: "Öffentliche RSS-Feeds und, wo es keine gibt, die Übersichtsseite des Mediums. Keine Abo-Inhalte, kein geschützter Zugang.",
  take3Title: "Ein Vorschaubild",
  take3Text: "Das Foto, das das Medium als Vorschau angibt, verkleinert und neben dem Titel gezeigt. Auch das Foto führt zum Artikel.",
  take4Title: "Für sieben Tage",
  take4Text: "Nach 7 Tagen werden Titel und Auszüge automatisch gelöscht. Laurin ist kein Archiv und wird keines.",
  giveTitle: "Was Laurin zurückgibt",
  giveLead: "Laurin hat keine eigene Leseseite: Jeder Weg führt zum Originalartikel.",
  give1Title: "Die Leser, einen Klick entfernt",
  give1Text: "Titel, Foto und die Schaltfläche „Weiterlesen bei …“ öffnen den Artikel auf der Seite des Mediums. Jeder Klick zu einer Redaktion wird anonym gezählt, ohne Cookies.",
  give2Title: "Gleich viel Platz für alle",
  give2Text: "Auf der Titelseite eine Geschichte pro Medium: Wer mehr veröffentlicht, füllt nicht die Seite. Jede Redaktion hat ihre Karte, mit Logo, Beschreibung und Link zur Website.",
  give3Title: "Leser aus der anderen Sprache",
  give3Text: "Wer Italienisch liest, trifft auf die deutsch- und ladinischsprachigen Medien, und umgekehrt. Wo der Browser es kann, werden Titel auf dem Gerät übersetzt; gelesen wird an der Quelle.",
  give4Title: "Die Nachrichten aus dem Ort",
  give4Text: "Die Seiten pro Gemeinde, wie /luogo/merano, bringen lokale Geschichten zu denen, die dort wohnen, aus allen Medien zusammen.",
  rulesTitle: "Die Regeln bestimmt die Redaktion",
  rulesLead: "Ein Medium kann jederzeit verlangen, aus Laurin herausgenommen zu werden, ohne Fotos (an ihrer Stelle steht sein Logo) oder nur mit dem Titel zu erscheinen oder anders vorgestellt zu werden: Name, Logo, Beschreibung. Eine Nachricht genügt, ohne Begründung.",
  botTitle: "Wie sich der Crawler vorstellt",
  botText: "im User-Agent-Header, mit dem Link zu dieser Seite.",
  paceTitle: "Wie oft er vorbeikommt",
  paceText: "Höchstens alle 15 Minuten pro Feed; Wochenzeitungen alle zwei Stunden.",
  feedTitle: "Für Pressestellen",
  feedText: "Ein RSS-Feed mit denselben Filtern wie die Seite: Medium, Thema, Gemeinde oder Stichwort.",
  write: "Für dein Medium schreiben",
  seeNewsrooms: "Die Redaktionen auf Laurin",
  footerStatement: "Informier dich. Bild dir eine Meinung. Mach mit.",
  legalNav: "Rechtliche Hinweise",
  privacyLink: "Datenschutz",
  cookieLink: "Cookie-Richtlinie",
  legalLink: "Impressum",
};

const uiLanguage = navigator.language?.toLowerCase().startsWith("de") ? "de" : "it";

function applyTranslations() {
  document.documentElement.lang = uiLanguage;
  if (uiLanguage === "it") return;
  document.title = "Für Redaktionen · Laurin";
  for (const element of document.querySelectorAll("[data-i18n]")) {
    const value = GERMAN[element.dataset.i18n];
    if (typeof value === "string") element.textContent = value;
  }
  for (const element of document.querySelectorAll("[data-i18n-aria]")) {
    const value = GERMAN[element.dataset.i18nAria];
    if (typeof value === "string") element.setAttribute("aria-label", value);
  }
}

applyTranslations();
