/**
 * The 116 municipalities of Alto Adige / Südtirol, grouped by district (Bezirksgemeinschaft /
 * comunità comprensoriale), with the names a headline may use for them.
 *
 * Why a hand-written list: the official names are stable, and the hard part is not the data but the
 * judgement about which names are safe to look for. Many South Tyrolean place names are also ordinary
 * words ("Chiusa" = closed, "Ora" = now, "Ultimo" = last, "Rasen" = lawn, "Abtei" = abbey) or other
 * places ("Cortina", "Wengen", "Völs" near Innsbruck). Each alias therefore says how it may be matched:
 *
 * - a plain string: matched anywhere, case-insensitive, as whole words (the default, for safe names);
 * - `{ exact }`: matched as written, case-sensitive, because only the written form is unambiguous
 *   ("Sëlva" with its diaeresis, "Magrè" with its accent);
 * - `{ after }`: matched only after a preposition of place ("a Ora", "in Auer", "am Ritten"), because
 *   the bare word is too common to mean the town on its own.
 */

export type DistrictSlug =
  | "bolzano"
  | "burgraviato"
  | "val-venosta"
  | "valle-isarco"
  | "alta-valle-isarco"
  | "val-pusteria"
  | "salto-sciliar"
  | "oltradige-bassa-atesina";

export interface LocalizedName {
  it: string;
  de: string;
  lld?: string;
}

/** A name that needs a preposition before it; `prepositions` narrows the default list for one alias. */
export interface AfterPreposition {
  after: string;
  prepositions?: readonly string[];
  /** Regular-expression source that must NOT follow the name, e.g. "\\s+San Giovanni" for Sesto. */
  notFollowedBy?: string;
}

/** A name matched exactly as written (case and diacritics), with no preposition needed. */
export interface ExactSpelling {
  exact: string;
}

export type Alias = string | AfterPreposition | ExactSpelling;

export interface District {
  slug: DistrictSlug;
  name: LocalizedName;
  /** Names of the whole district (Pustertal, Val Venosta…): a story naming one is tagged with the district. */
  aliases: readonly Alias[];
}

export interface Municipality {
  slug: string;
  district: DistrictSlug;
  name: LocalizedName;
  /** Every name the municipality is looked for by, official names included. */
  aliases: readonly Alias[];
}

/** A valley or landmark spanning a few municipalities: a story naming it is tagged with all of them. */
export interface Area {
  aliases: readonly Alias[];
  municipalities: readonly string[];
}

export const DISTRICTS: readonly District[] = [
  { slug: "bolzano", name: { it: "Bolzano", de: "Bozen" }, aliases: [] },
  {
    slug: "burgraviato",
    name: { it: "Burgraviato", de: "Burggrafenamt" },
    aliases: ["Burgraviato", "Burggrafenamt", "Burggräfler"],
  },
  {
    slug: "val-venosta",
    name: { it: "Val Venosta", de: "Vinschgau" },
    aliases: ["Val Venosta", "Venosta", "Vinschgau", "Vinschger", "venostano", "venostana", "venostani", "venostane"],
  },
  {
    slug: "valle-isarco",
    name: { it: "Valle Isarco", de: "Eisacktal" },
    aliases: ["Valle Isarco", "Bassa Valle Isarco", "Eisacktal", "Eisacktaler"],
  },
  {
    slug: "alta-valle-isarco",
    name: { it: "Alta Valle Isarco", de: "Wipptal" },
    aliases: ["Alta Valle Isarco", "Wipptal", "Wipptaler"],
  },
  {
    slug: "val-pusteria",
    name: { it: "Val Pusteria", de: "Pustertal" },
    aliases: ["Val Pusteria", "Alta Pusteria", "Pusteria", "Pustertal", "Hochpustertal", "Pustertaler", "Pusterer", "pusterese", "pusteresi"],
  },
  {
    slug: "salto-sciliar",
    name: { it: "Salto-Sciliar", de: "Salten-Schlern" },
    aliases: ["Salto-Sciliar", "Salto Sciliar", "Salten-Schlern", "Salten Schlern", "Sciliar", "Schlern"],
  },
  {
    slug: "oltradige-bassa-atesina",
    name: { it: "Oltradige e Bassa Atesina", de: "Überetsch-Unterland" },
    aliases: ["Oltradige", "Bassa Atesina", "Überetsch", "Überetscher", "Unterland", "Unterlandler", "Überetsch-Unterland", "Strada del Vino", "Weinstraße"],
  },
];

/** Shorthand for a municipality: Italian and German names are always aliases unless `notPlain` says otherwise. */
function place(
  slug: string,
  district: DistrictSlug,
  it: string,
  de: string,
  options: { lld?: string; extra?: readonly Alias[]; notPlain?: readonly string[] } = {},
): Municipality {
  const notPlain = new Set(options.notPlain ?? []);
  const official = [it, de, options.lld].filter((name): name is string => Boolean(name) && !notPlain.has(name!));
  return {
    slug,
    district,
    name: { it, de, ...(options.lld ? { lld: options.lld } : {}) },
    aliases: [...new Set(official), ...(options.extra ?? [])],
  };
}

/** Prepositions of place, Italian then German; a name in `after` must follow one of them. */
export const PLACE_PREPOSITIONS = ["a", "ad", "di", "da", "in", "per", "verso", "tra", "fra", "nach", "aus", "von", "bei", "zu"] as const;

export const MUNICIPALITIES: readonly Municipality[] = [
  // ---------- Bolzano ----------
  place("bolzano", "bolzano", "Bolzano", "Bozen", {
    extra: ["Bozner", "Boznerin", "bolzanino", "bolzanina", "bolzanini", "bolzanine", "Oltrisarco"],
  }),

  // ---------- Burgraviato / Burggrafenamt ----------
  place("merano", "burgraviato", "Merano", "Meran", {
    extra: ["Meraner", "meranese", "meranesi", "Sinigo", "Sinich", "Maia Alta", "Maia Bassa", "Obermais", "Untermais"],
  }),
  place("avelengo", "burgraviato", "Avelengo", "Hafling"),
  place("caines", "burgraviato", "Caines", "Kuens"),
  place("cermes", "burgraviato", "Cermes", "Tscherms"),
  place("gargazzone", "burgraviato", "Gargazzone", "Gargazon"),
  place("lagundo", "burgraviato", "Lagundo", "Algund"),
  // "lana" is wool in Italian
  place("lana", "burgraviato", "Lana", "Lana", { notPlain: ["Lana"], extra: [{ after: "Lana" }, "Lananer"] }),
  place("lauregno", "burgraviato", "Lauregno", "Laurein"),
  place("marlengo", "burgraviato", "Marlengo", "Marling"),
  place("moso-in-passiria", "burgraviato", "Moso in Passiria", "Moos in Passeier"),
  place("naturno", "burgraviato", "Naturno", "Naturns", { extra: ["Naturnser"] }),
  place("nalles", "burgraviato", "Nalles", "Nals"),
  place("parcines", "burgraviato", "Parcines", "Partschins"),
  place("plaus", "burgraviato", "Plaus", "Plaus"),
  // "Burgstall" is a common German place and family name
  place("postal", "burgraviato", "Postal", "Burgstall", { notPlain: ["Burgstall"], extra: [{ after: "Burgstall" }] }),
  // "proves" is an English word
  place("proves", "burgraviato", "Proves", "Proveis", { notPlain: ["Proves"], extra: [{ after: "Proves" }] }),
  place("rifiano", "burgraviato", "Rifiano", "Riffian"),
  place("san-leonardo-in-passiria", "burgraviato", "San Leonardo in Passiria", "St. Leonhard in Passeier", {
    extra: [{ after: "St. Leonhard" }],
  }),
  place("san-martino-in-passiria", "burgraviato", "San Martino in Passiria", "St. Martin in Passeier"),
  place("san-pancrazio", "burgraviato", "San Pancrazio", "St. Pankraz"),
  // "scena" is a scene in Italian
  place("scena", "burgraviato", "Scena", "Schenna", { notPlain: ["Scena"], extra: [{ after: "Scena" }] }),
  place("senale-san-felice", "burgraviato", "Senale-San Felice", "Unsere Liebe Frau im Walde-St. Felix", {
    extra: ["Senale", "Unsere Liebe Frau im Walde", "St. Felix"],
  }),
  place("tesimo", "burgraviato", "Tesimo", "Tisens", { extra: ["Prissiano", "Prissian"] }),
  // "Tirol" alone is the region, and even "a Tirolo" is often Austria's Tyrol ("davanti a Tirolo e Baviera")
  place("tirolo", "burgraviato", "Tirolo", "Tirol", {
    notPlain: ["Tirolo", "Tirol"],
    extra: ["Dorf Tirol"],
  }),
  // "ultimo" is last in Italian
  place("ultimo", "burgraviato", "Ultimo", "Ulten", { notPlain: ["Ultimo"], extra: [{ after: "Ultimo" }, "Santa Valburga", "St. Walburg"] }),
  // "voran" is forward in German, "Verano" is also a Roman cemetery and a town in Brianza
  place("verano", "burgraviato", "Verano", "Vöran", {
    notPlain: ["Verano", "Vöran"],
    extra: [{ after: "Verano", notFollowedBy: "\\s+Brianza" }, { exact: "Vöran" }],
  }),

  // ---------- Val Venosta / Vinschgau ----------
  place("castelbello-ciardes", "val-venosta", "Castelbello-Ciardes", "Kastelbell-Tschars", {
    extra: ["Castelbello", "Ciardes", "Kastelbell", "Tschars"],
  }),
  place("curon-venosta", "val-venosta", "Curon Venosta", "Graun im Vinschgau", {
    extra: ["Curon", "Graun", "Resia", "Reschen", "Lago di Resia", "Reschensee", "Passo Resia", "Reschenpass"],
  }),
  place("glorenza", "val-venosta", "Glorenza", "Glurns"),
  place("laces", "val-venosta", "Laces", "Latsch", { extra: ["Coldrano", "Goldrain", "Latscher"] }),
  place("lasa", "val-venosta", "Lasa", "Laas", { extra: ["Laaser"] }),
  place("malles-venosta", "val-venosta", "Malles Venosta", "Mals", { extra: ["Malles", "Malser", "Burgusio", "Burgeis"] }),
  // "martello" is a hammer, "Martell" a family name
  place("martello", "val-venosta", "Martello", "Martell", {
    notPlain: ["Martello", "Martell"],
    extra: [{ after: "Martello" }, { after: "Martell" }, "Val Martello", "Martelltal"],
  }),
  place("prato-allo-stelvio", "val-venosta", "Prato allo Stelvio", "Prad am Stilfser Joch", { extra: [{ after: "Prad" }] }),
  place("senales", "val-venosta", "Senales", "Schnals", { extra: ["Val Senales", "Schnalstal"] }),
  place("silandro", "val-venosta", "Silandro", "Schlanders", { extra: ["Schlanderser"] }),
  place("sluderno", "val-venosta", "Sluderno", "Schluderns"),
  place("stelvio", "val-venosta", "Stelvio", "Stilfs", {
    extra: ["Passo dello Stelvio", "Stilfser Joch", "Solda", "Sulden", "Trafoi"],
  }),
  place("tubre", "val-venosta", "Tubre", "Taufers im Münstertal", { extra: [] }),

  // ---------- Valle Isarco / Eisacktal ----------
  place("bressanone", "valle-isarco", "Bressanone", "Brixen", {
    extra: ["Brixner", "brissinese", "brissinesi", "Plose", "Milland"],
  }),
  place("barbiano", "valle-isarco", "Barbiano", "Barbian"),
  // "chiusa" is closed in Italian: "strada chiusa" must not land in Klausen
  place("chiusa", "valle-isarco", "Chiusa", "Klausen", { notPlain: ["Chiusa"], extra: [{ after: "Chiusa" }] }),
  place("funes", "valle-isarco", "Funes", "Villnöß", { extra: ["Villnöss", "Val di Funes", "Villnößtal", "Villnösstal"] }),
  place("laion", "valle-isarco", "Laion", "Lajen"),
  place("luson", "valle-isarco", "Luson", "Lüsen"),
  place("naz-sciaves", "valle-isarco", "Naz-Sciaves", "Natz-Schabs", { extra: ["Sciaves", "Schabs"] }),
  place("ponte-gardena", "valle-isarco", "Ponte Gardena", "Waidbruck"),
  place("rio-di-pusteria", "valle-isarco", "Rio di Pusteria", "Mühlbach", {
    notPlain: ["Mühlbach"],
    extra: [{ after: "Mühlbach" }, "Maranza", "Meransen"],
  }),
  place("rodengo", "valle-isarco", "Rodengo", "Rodeneck"),
  // "Varna" is a Bulgarian city
  place("varna", "valle-isarco", "Varna", "Vahrn", { notPlain: ["Varna"], extra: [{ after: "Varna" }, "Novacella", "Kloster Neustift"] }),
  place("velturno", "valle-isarco", "Velturno", "Feldthurns"),
  place("villandro", "valle-isarco", "Villandro", "Villanders"),

  // ---------- Alta Valle Isarco / Wipptal ----------
  place("vipiteno", "alta-valle-isarco", "Vipiteno", "Sterzing", { extra: ["Sterzinger", "vipitenese", "vipitenesi"] }),
  place("brennero", "alta-valle-isarco", "Brennero", "Brenner", { extra: ["Colle Isarco", "Gossensass", "Gossensaß"] }),
  place("campo-di-trens", "alta-valle-isarco", "Campo di Trens", "Freienfeld", { extra: [{ after: "Mules" }, "Mauls"] }),
  // "fortezza" is a fortress in Italian
  place("fortezza", "alta-valle-isarco", "Fortezza", "Franzensfeste", { notPlain: ["Fortezza"], extra: [{ after: "Fortezza" }] }),
  place("racines", "alta-valle-isarco", "Racines", "Ratschings", { extra: ["Ridanna", "Ridnaun", "Mareta", "Mareit"] }),
  place("val-di-vizze", "alta-valle-isarco", "Val di Vizze", "Pfitsch", { extra: ["Pfitschtal"] }),

  // ---------- Val Pusteria / Pustertal ----------
  place("brunico", "val-pusteria", "Brunico", "Bruneck", {
    extra: ["Brunecker", "brunicense", "brunicensi", "Riscone", "Reischach", "Plan de Corones", "Kronplatz"],
  }),
  // "badia" and "Abtei" are abbeys
  place("badia", "val-pusteria", "Badia", "Abtei", {
    notPlain: ["Badia", "Abtei"],
    extra: [{ after: "Badia" }, { after: "Abtei", prepositions: ["in", "nach", "aus"] }, "Pedraces", "Pedratsches", "San Cassiano", "St. Kassian", "San Ciascian", "La Ila"],
  }),
  place("braies", "val-pusteria", "Braies", "Prags", { extra: ["Lago di Braies", "Pragser Wildsee"] }),
  place("campo-tures", "val-pusteria", "Campo Tures", "Sand in Taufers"),
  place("chienes", "val-pusteria", "Chienes", "Kiens", { extra: ["Casteldarne", { after: "Ehrenburg" }] }),
  place("corvara-in-badia", "val-pusteria", "Corvara in Badia", "Corvara", { lld: "Corvara", extra: ["Colfosco", "Kolfuschg", "Calfosch"] }),
  place("dobbiaco", "val-pusteria", "Dobbiaco", "Toblach", { extra: ["Toblacher"] }),
  place("falzes", "val-pusteria", "Falzes", "Pfalzen"),
  place("gais", "val-pusteria", "Gais", "Gais"),
  // "la valle" is an ordinary phrase, Wengen is also the Swiss ski resort of the Lauberhorn
  place("la-valle", "val-pusteria", "La Valle", "Wengen", { lld: "La Val", notPlain: ["La Valle", "Wengen", "La Val"], extra: [{ after: "La Valle" }] }),
  place("marebbe", "val-pusteria", "Marebbe", "Enneberg", {
    lld: "Mareo",
    extra: ["San Vigilio di Marebbe", "St. Vigil"],
  }),
  place("monguelfo-tesido", "val-pusteria", "Monguelfo-Tesido", "Welsberg-Taisten", { extra: ["Monguelfo", "Tesido", "Welsberg", "Taisten"] }),
  place("perca", "val-pusteria", "Perca", "Percha"),
  place("predoi", "val-pusteria", "Predoi", "Prettau"),
  // "Rasen" is a lawn in German
  place("rasun-anterselva", "val-pusteria", "Rasun-Anterselva", "Rasen-Antholz", {
    extra: ["Rasun", "Anterselva", "Antholz", "Antholzer", { after: "Rasen", prepositions: ["in", "nach", "aus"] }],
  }),
  place("san-candido", "val-pusteria", "San Candido", "Innichen", { extra: ["Innichner", "Versciaco", "Vierschach", "Prato alla Drava", "Winnebach"] }),
  place("san-lorenzo-di-sebato", "val-pusteria", "San Lorenzo di Sebato", "St. Lorenzen"),
  place("san-martino-in-badia", "val-pusteria", "San Martino in Badia", "St. Martin in Thurn", { lld: "San Martin de Tor", extra: ["Lungiarü", "Longiarù", "Campill"] }),
  place("selva-dei-molini", "val-pusteria", "Selva dei Molini", "Mühlwald"),
  // "sesto" is sixth, and Sesto San Giovanni is near Milan
  place("sesto", "val-pusteria", "Sesto", "Sexten", {
    notPlain: ["Sesto"],
    extra: ["Sesto Pusteria", "Sextner", { after: "Sesto", notFollowedBy: "\\s+(?:San|S\\.|Fiorentino|Calende|Campano|ed Uniti)" }],
  }),
  place("terento", "val-pusteria", "Terento", "Terenten"),
  place("valdaora", "val-pusteria", "Valdaora", "Olang", { extra: ["Olanger"] }),
  place("valle-aurina", "val-pusteria", "Valle Aurina", "Ahrntal", { extra: ["Ahrntaler", "Cadipietra", { after: "Steinhaus" }, "Lutago", "Luttach"] }),
  place("valle-di-casies", "val-pusteria", "Valle di Casies", "Gsies", { extra: ["Casies", "Gsieser"] }),
  place("vandoies", "val-pusteria", "Vandoies", "Vintl", { extra: ["Fundres", "Pfunders"] }),
  // Niederdorf is a common German place name
  place("villabassa", "val-pusteria", "Villabassa", "Niederdorf", { notPlain: ["Niederdorf"], extra: [{ after: "Niederdorf" }] }),

  // ---------- Salto-Sciliar / Salten-Schlern ----------
  place("castelrotto", "salto-sciliar", "Castelrotto", "Kastelruth", {
    extra: ["Kastelruther", "Siusi", "Alpe di Siusi", "Seiser Alm", { after: "Seis" }, "Seis am Schlern"],
  }),
  place("cornedo-all-isarco", "salto-sciliar", "Cornedo all'Isarco", "Karneid", {
    extra: [
      { after: "Cornedo", notFollowedBy: "\\s+Vicentino" },
      { after: "Cardano", notFollowedBy: "\\s+al\\s+Campo" },
      "Kardaun",
      "Collepietra",
      "Steinegg",
      "Prato all'Isarco",
      { after: "Blumau" },
    ],
  }),
  // "fie" and "Völs" alone are ambiguous: Völs is also a town near Innsbruck
  place("fie-allo-sciliar", "salto-sciliar", "Fiè allo Sciliar", "Völs am Schlern", {
    extra: [{ exact: "Fiè" }, { after: "Völs", notFollowedBy: "\\s+bei\\s+Innsbruck" }, "Völser"],
  }),
  place("meltina", "salto-sciliar", "Meltina", "Mölten"),
  place("nova-levante", "salto-sciliar", "Nova Levante", "Welschnofen", {
    // "carezza" is a caress in Italian
    extra: [{ after: "Carezza" }, "Lago di Carezza", "Karersee", "Karerpass", "Passo di Costalunga"],
  }),
  place("nova-ponente", "salto-sciliar", "Nova Ponente", "Deutschnofen", { extra: ["Obereggen"] }),
  place("ortisei", "salto-sciliar", "Ortisei", "St. Ulrich in Gröden", { lld: "Urtijëi", extra: ["St. Ulrich"] }),
  // "am Ritten" is how German says it; "ritten" alone is a verb (rode)
  place("renon", "salto-sciliar", "Renon", "Ritten", {
    notPlain: ["Ritten"],
    extra: [{ after: "Ritten", prepositions: ["am", "vom", "auf dem", "Am", "Vom"] }, "Rittner", "Collalbo", "Klobenstein", "Soprabolzano", "Oberbozen"],
  }),
  place("san-genesio-atesino", "salto-sciliar", "San Genesio Atesino", "Jenesien", { extra: ["San Genesio"] }),
  place("santa-cristina-valgardena", "salto-sciliar", "Santa Cristina Valgardena", "St. Christina in Gröden", {
    lld: "Santa Cristina Gherdëina",
    extra: ["St. Christina", "Santa Cristina in Val Gardena", { after: "Santa Cristina" }],
  }),
  place("sarentino", "salto-sciliar", "Sarentino", "Sarntal", { extra: ["Sarnthein", "Val Sarentino", "Sarntaler"] }),
  // "selva" is a forest in Italian; the Ladin spelling with ë is unambiguous
  place("selva-di-val-gardena", "salto-sciliar", "Selva di Val Gardena", "Wolkenstein in Gröden", {
    lld: "Sëlva",
    notPlain: ["Sëlva"],
    extra: [
      "Selva Gardena",
      // "Oswald von Wolkenstein" is the medieval poet, and there is a Wolkenstein in Saxony
      { after: "Wolkenstein", prepositions: ["in", "nach", "aus", "bei"] },
      { exact: "Sëlva" },
      { after: "Selva", notFollowedBy: "\\s+(?:dei|di\\s+Cadore|di\\s+Progno|Nera|di\\s+Val\\s+Gardena)" },
    ],
  }),
  // "tires" and "Tiers" are English and French words
  place("tires", "salto-sciliar", "Tires", "Tiers", { notPlain: ["Tires", "Tiers"], extra: [{ after: "Tires" }, { after: "Tiers" }, "Tierser"] }),

  // ---------- Oltradige e Bassa Atesina / Überetsch-Unterland ----------
  place("aldino", "oltradige-bassa-atesina", "Aldino", "Aldein"),
  place("andriano", "oltradige-bassa-atesina", "Andriano", "Andrian"),
  place("anterivo", "oltradige-bassa-atesina", "Anterivo", "Altrei"),
  place("appiano", "oltradige-bassa-atesina", "Appiano sulla Strada del Vino", "Eppan an der Weinstraße", {
    extra: ["Appiano", "Eppan", "Eppaner", "Cornaiano", "Girlan", "San Michele Appiano", "San Paolo Appiano", "St. Pauls", "Frangarto", "Frangart"],
  }),
  place("bronzolo", "oltradige-bassa-atesina", "Bronzolo", "Branzoll"),
  place("caldaro", "oltradige-bassa-atesina", "Caldaro sulla Strada del Vino", "Kaltern an der Weinstraße", {
    extra: ["Caldaro", "Kaltern", "Kalterer", "Lago di Caldaro"],
  }),
  place("cortaccia", "oltradige-bassa-atesina", "Cortaccia sulla Strada del Vino", "Kurtatsch an der Weinstraße", { extra: ["Cortaccia", "Kurtatsch"] }),
  // "Cortina" alone is Cortina d'Ampezzo
  place("cortina-sulla-strada-del-vino", "oltradige-bassa-atesina", "Cortina sulla Strada del Vino", "Kurtinig an der Weinstraße", { extra: ["Kurtinig"] }),
  place("egna", "oltradige-bassa-atesina", "Egna", "Neumarkt", {
    notPlain: ["Neumarkt"],
    extra: [{ after: "Neumarkt", notFollowedBy: "\\s+(?:in\\s+der|am|im|in\\s+Steiermark)" }, { after: "Laghetti" }, "Laag"],
  }),
  place("laives", "oltradige-bassa-atesina", "Laives", "Leifers", { extra: ["Leiferer", "laivese", "laivesi"] }),
  // "magre" is thin in Italian: only the accented spelling is the village
  place("magre", "oltradige-bassa-atesina", "Magrè sulla Strada del Vino", "Margreid an der Weinstraße", { extra: [{ exact: "Magrè" }, "Margreid"] }),
  // "montagna" is a mountain and is capitalised in many names ("Gente di Montagna"); "Montan" is an industry prefix
  place("montagna", "oltradige-bassa-atesina", "Montagna", "Montan", {
    notPlain: ["Montagna", "Montan"],
    extra: [{ after: "Montagna", prepositions: ["a"] }, { after: "Montan" }, "Montagna sulla Strada del Vino"],
  }),
  // "ora" is now in Italian, "Auer" a family name
  place("ora", "oltradige-bassa-atesina", "Ora", "Auer", { notPlain: ["Ora", "Auer"], extra: [{ after: "Ora" }, { after: "Auer" }] }),
  place("salorno", "oltradige-bassa-atesina", "Salorno", "Salurn", { extra: ["Salurner"] }),
  place("termeno", "oltradige-bassa-atesina", "Termeno sulla Strada del Vino", "Tramin an der Weinstraße", { extra: ["Termeno", "Tramin"] }),
  place("terlano", "oltradige-bassa-atesina", "Terlano", "Terlan", { extra: ["Vilpiano", "Vilpian", "Settequerce", "Siebeneich"] }),
  place("trodena", "oltradige-bassa-atesina", "Trodena nel Parco Naturale", "Truden im Naturpark", { extra: ["Trodena", "Truden"] }),
  place("vadena", "oltradige-bassa-atesina", "Vadena", "Pfatten"),
];

/** Valleys and landmarks that name several municipalities at once. */
export const AREAS: readonly Area[] = [
  {
    aliases: ["Val Gardena", "Valgardena", "Gröden", "Grödner", "Grödental", "Gherdëina", "gardenese", "gardenesi"],
    municipalities: ["ortisei", "santa-cristina-valgardena", "selva-di-val-gardena"],
  },
  {
    aliases: ["Val Badia", "Gadertal", "Gadertaler", "badiotto", "badiotta", "badiotti"],
    municipalities: ["badia", "corvara-in-badia", "la-valle", "san-martino-in-badia", "marebbe"],
  },
  { aliases: ["Alta Badia", "Hochabtei"], municipalities: ["badia", "corvara-in-badia", "la-valle"] },
  {
    aliases: ["Val Passiria", "Passiria", "Passeier", "Passeiertal", "Passeirer"],
    municipalities: ["san-leonardo-in-passiria", "san-martino-in-passiria", "moso-in-passiria"],
  },
  { aliases: ["Val d'Ultimo", "Val di Ultimo", "Ultental", "Ultner"], municipalities: ["ultimo", "san-pancrazio"] },
  { aliases: ["Alta Val di Non", "Deutschnonsberg"], municipalities: ["lauregno", "proves", "senale-san-felice"] },
];

/** Every district or municipality slug a filter may name. */
export function isKnownPlace(slug: string): boolean {
  return DISTRICTS.some((district) => district.slug === slug) || MUNICIPALITIES.some((municipality) => municipality.slug === slug);
}

/**
 * The tags a story must carry to belong to `slug`: a municipality is itself, a district is its own tag
 * plus every municipality in it. Unknown slugs give an empty list.
 */
export function placeTagsFor(slug: string): string[] {
  const district = DISTRICTS.find((entry) => entry.slug === slug);
  if (district) {
    const members = MUNICIPALITIES.filter((municipality) => municipality.district === district.slug).map((municipality) => municipality.slug);
    return [...new Set([district.slug, ...members])];
  }
  return MUNICIPALITIES.some((municipality) => municipality.slug === slug) ? [slug] : [];
}
