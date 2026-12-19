import { describe, expect, it } from "vitest";
import { AREAS, DISTRICTS, MUNICIPALITIES, placeTagsFor } from "./gazetteer.js";
import { findPlaces, normalizePlaceText } from "./match.js";

describe("gazetteer", () => {
  it("lists the 116 municipalities once each, in their official districts", () => {
    expect(MUNICIPALITIES).toHaveLength(116);
    expect(new Set(MUNICIPALITIES.map((municipality) => municipality.slug)).size).toBe(116);
    const perDistrict = Object.fromEntries(
      DISTRICTS.map((district) => [district.slug, MUNICIPALITIES.filter((municipality) => municipality.district === district.slug).length]),
    );
    expect(perDistrict).toEqual({
      bolzano: 1,
      burgraviato: 26,
      "val-venosta": 13,
      "valle-isarco": 13,
      "alta-valle-isarco": 6,
      "val-pusteria": 26,
      "salto-sciliar": 13,
      "oltradige-bassa-atesina": 18,
    });
  });

  it("only points valleys at municipalities that exist", () => {
    const slugs = new Set(MUNICIPALITIES.map((municipality) => municipality.slug));
    for (const area of AREAS) for (const slug of area.municipalities) expect(slugs.has(slug)).toBe(true);
  });

  it("expands a district into its own tag plus its municipalities", () => {
    expect(placeTagsFor("alta-valle-isarco")).toEqual(["alta-valle-isarco", "vipiteno", "brennero", "campo-di-trens", "fortezza", "racines", "val-di-vizze"]);
    expect(placeTagsFor("merano")).toEqual(["merano"]);
    expect(placeTagsFor("atlantide")).toEqual([]);
  });
});

describe("normalizePlaceText", () => {
  it("meets URL slugs halfway: umlauts spelled out, accents and punctuation dropped", () => {
    expect(normalizePlaceText("Völs am Schlern")).toBe("voels am schlern");
    expect(normalizePlaceText("Fiè allo Sciliar")).toBe("fie allo sciliar");
    expect(normalizePlaceText("Gossensaß")).toBe("gossensass");
    expect(normalizePlaceText("Cornedo all'Isarco")).toBe("cornedo all isarco");
  });
});

describe("findPlaces", () => {
  it("finds municipalities by their Italian, German and Ladin names", () => {
    expect(findPlaces({ title: "Weihnachtsmarkt in Brixen eröffnet" })).toEqual(["bressanone"]);
    expect(findPlaces({ title: "Natale a Merano e a Lana, piazze piene" })).toEqual(["lana", "merano"]);
    expect(findPlaces({ title: "Na bela festa a Urtijëi" })).toEqual(["ortisei"]);
    expect(findPlaces({ title: "Ospedale di Silandro, nuovo primario" })).toEqual(["silandro"]);
  });

  it("reads adjectives and hamlets as their municipality", () => {
    expect(findPlaces({ title: "Bozner Gemeinderat genehmigt Haushalt" })).toEqual(["bolzano"]);
    expect(findPlaces({ title: "Lavori a Sinigo, chiusa la provinciale" })).toEqual(["merano"]);
    expect(findPlaces({ title: "Biathlon-Weltcup in Antholz" })).toEqual(["rasun-anterselva"]);
  });

  it("tags districts and valleys", () => {
    expect(findPlaces({ title: "Neve in Val Venosta" })).toEqual(["val-venosta"]);
    expect(findPlaces({ title: "Lawinengefahr in Gröden" })).toEqual(["ortisei", "santa-cristina-valgardena", "selva-di-val-gardena"]);
  });

  it("prefers the longest name: Rio di Pusteria is in Valle Isarco, not in Val Pusteria", () => {
    expect(findPlaces({ title: "Incendio a Rio di Pusteria" })).toEqual(["rio-di-pusteria"]);
    expect(findPlaces({ title: "Sesto Pusteria, nuova cabinovia" })).toEqual(["sesto"]);
  });

  it("does not mistake ordinary words for towns", () => {
    expect(findPlaces({ title: "Strada chiusa per neve fino a domani" })).toEqual([]);
    expect(findPlaces({ title: "Ora basta con i ritardi dei treni" })).toEqual([]);
    expect(findPlaces({ title: "All'ultimo minuto il gol della vittoria" })).toEqual([]);
    expect(findPlaces({ title: "Una carezza in un pugno" })).toEqual([]);
    expect(findPlaces({ title: "Sie ritten durch den Wald" })).toEqual([]);
    expect(findPlaces({ title: "Der Rasen im Stadion ist gefroren" })).toEqual([]);
    expect(findPlaces({ title: "Le magre consolazioni del bilancio" })).toEqual([]);
    expect(findPlaces({ title: "Nel mezzo del cammin, in una selva oscura" })).toEqual([]);
  });

  it("finds ambiguous names after a preposition of place", () => {
    expect(findPlaces({ title: "Incidente a Ora, ferito un ciclista" })).toEqual(["ora"]);
    expect(findPlaces({ title: "Unfall in Auer: zwei Verletzte" })).toEqual(["ora"]);
    expect(findPlaces({ title: "Neve a Chiusa, disagi sulla statale" })).toEqual(["chiusa"]);
    expect(findPlaces({ title: "Neue Gondel am Ritten" })).toEqual(["renon"]);
    expect(findPlaces({ title: "A Ora il nuovo asilo" })).toEqual(["ora"]);
  });

  it("leaves other places with the same name alone", () => {
    expect(findPlaces({ title: "Peter Auer gewinnt den Preis" })).toEqual([]);
    expect(findPlaces({ title: "Rapina a Sesto San Giovanni" })).toEqual([]);
    expect(findPlaces({ title: "Lauberhorn: Abfahrt in Wengen abgesagt" })).toEqual([]);
    expect(findPlaces({ title: "Cortina, conto alla rovescia per le gare" })).toEqual([]);
    expect(findPlaces({ title: "Arge Alp, Alto Adige primo davanti a Tirolo e Baviera" })).toEqual([]);
    expect(findPlaces({ title: "Tragedia in Montagna, muore un escursionista" })).toEqual([]);
    expect(findPlaces({ title: "Ein Lied von Oswald von Wolkenstein" })).toEqual([]);
    expect(findPlaces({ title: "Unfall in Wolkenstein" })).toEqual(["selva-di-val-gardena"]);
    expect(findPlaces({ title: "Grande festa a Sëlva" })).toEqual(["selva-di-val-gardena"]);
  });

  it("trusts the outlet's own sections in the URL", () => {
    expect(findPlaces({ title: "Öffnungszeiten an den Feiertagen", url: "https://www.stol.it/artikel/mein-gemeindeblatt/gemeinde-voels-am-schlern/oeffnungszeiten" })).toEqual(["fie-allo-sciliar"]);
    expect(findPlaces({ title: "Recyclinghof geschlossen", url: "https://www.stol.it/artikel/mein-gemeindeblatt/stadtgemeinde-bruneck/recyclinghof" })).toEqual(["brunico"]);
    expect(findPlaces({ title: "Sitzung des Gemeinderates", url: "https://www.stol.it/artikel/mein-gemeindeblatt/gemeinde-abtei/sitzung" })).toEqual(["badia"]);
    expect(findPlaces({ title: "Cantieri in via Volta", url: "https://www.altoadige.it/cronaca/bolzano/cantieri-in-via-volta-1.123" })).toEqual(["bolzano"]);
  });

  it("ignores datelines, province-wide bodies and hospitals: they name Bolzano without placing the story there", () => {
    expect(findPlaces({ title: "Vereine dürfen nicht die Leidtragenden sein", summary: "Bozen – Der Dachverband für Soziales fordert mehr Mittel." })).toEqual([]);
    expect(findPlaces({ title: "Spezialsättel für die Reha", summary: "Bozen/Padua – Die Volksbank hat den Kauf finanziert." })).toEqual([]);
    expect(findPlaces({ title: "Neve, chiusi i passi", summary: "(ANSA) - BOLZANO, 19 DIC - Chiusi i passi dolomitici." })).toEqual([]);
    expect(findPlaces({ title: "Attacco informatico alla Provincia di Bolzano" })).toEqual([]);
    expect(findPlaces({ title: "Handelskammer Bozen: Konjunktur stabil" })).toEqual([]);
    expect(findPlaces({ title: "Unfall in Kastelruth", summary: "Der Mann wurde ins Bozner Krankenhaus gebracht." })).toEqual(["castelrotto"]);
    expect(findPlaces({ title: "Incidenti sulla statale dello Stelvio" })).toEqual([]);
    // A dateline that is the story's own place stays
    expect(findPlaces({ title: "Neuer Kreisverkehr", summary: "Meran – Die Arbeiten beginnen im Jänner." })).toEqual(["merano"]);
    expect(findPlaces({ title: "Bolzano, cantieri in via Volta" })).toEqual(["bolzano"]);
  });

  it("ignores sections that name the newsroom rather than the place", () => {
    expect(findPlaces({ title: "Nuovo assessore alla sanità", url: "https://www.rainews.it/tgr/bolzano/articoli/2026/12/nuovo-assessore" })).toEqual([]);
    // The last segment is the article's slug: its words are headline words, already checked in the text
    expect(findPlaces({ title: "Una giornata di sole", url: "https://example.it/cronaca/una-giornata-a-merano" })).toEqual([]);
  });
});
