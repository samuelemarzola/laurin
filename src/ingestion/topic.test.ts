import { describe, expect, it } from "vitest";
import { classifyTopic } from "./topic.js";

describe("classifyTopic", () => {
  it("reads the section from the URL path", () => {
    expect(classifyTopic({ url: "https://www.stol.it/artikel/sport/verletzungsschock", title: "Schock im Team" })).toBe("sport");
    expect(classifyTopic({ url: "https://www.suedtirolnews.it/politik/rittner-bahn", title: "Rittner Bahn" })).toBe("politica");
    expect(classifyTopic({ url: "https://www.altoadige.it/italia-mondo/salvini-xyz", title: "Salvini risponde" })).toBe("mondo");
  });

  it("ignores the article slug, which is part of the headline", () => {
    expect(classifyTopic({ url: "https://example.it/2026/12/04/sport", title: "Nessun indizio" })).toBeNull();
  });

  it("uses the feed's categories when the URL has no section", () => {
    expect(classifyTopic({ url: "https://example.it/2026/12/04/abc/", title: "Nessun indizio", categories: ["Wirtschaft"] })).toBe("economia");
  });

  it("lets the headline refine a generic local-news section", () => {
    expect(classifyTopic({ url: "https://www.altoadige.it/cronaca/bolzano/x", title: "Scuola, nuove regole per le valutazioni" })).toBe("societa");
    expect(classifyTopic({ url: "https://www.altoadige.it/cronaca/bolzano/x", title: "Bolzano, cantieri in via Volta" })).toBe("cronaca");
  });

  it("moves stories about elsewhere out of the local topics", () => {
    expect(classifyTopic({ url: "https://www.stol.it/artikel/chronik/x", title: "Gaza-Friedenstruppe bereitet sich auf Einsatz vor" })).toBe("mondo");
    expect(classifyTopic({ url: "https://radionbc.it/x/", title: "A Milano le Olimpiadi dell'Urologia, sfida tra robotica e IA" })).toBe("mondo");
    // A South Tyrolean place keeps the story local even when another place is named
    expect(classifyTopic({ url: "https://www.rainews.it/tgr/bolzano/x", title: "Idroelettrico, prezzo deciso da Roma. Kompatscher: norma incostituzionale" })).toBe("politica");
  });

  it("falls back to headline words in Italian and German", () => {
    expect(classifyTopic({ url: "https://radionbc.it/x/", title: "In possesso di 14 chili di droga, arrestato a Bolzano" })).toBe("cronaca");
    expect(classifyTopic({ url: "https://www.tageszeitung.it/2026/12/05/x/", title: "Landtag lehnt Antrag ab" })).toBe("politica");
    expect(classifyTopic({ url: "https://www.tageszeitung.it/2026/12/05/x/", title: "Weihnachtsmarkt öffnet in Brixen" })).toBe("cultura");
    expect(classifyTopic({ url: "https://www.tageszeitung.it/2026/12/05/x/", title: "Der Schuldenberg" })).toBeNull();
  });
});
