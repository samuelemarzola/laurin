import { describe, expect, it } from "vitest";
import { KontentIngestor } from "./kontent-ingestor.js";

/** A trimmed Delivery API answer, shaped like the Province's real one. */
const response = {
  items: [
    {
      system: { language: "it" },
      elements: {
        title: { value: "CallBus a Valdaora, in un anno quasi 22.000 passeggeri" },
        subtitle: { value: "Oltre 11.600 corse per l’offerta di mobilità flessibile" },
        url: { value: "callbus-a-valdaora-in-un-anno-quasi-22-000-passeggeri" },
        date: { value: "2026-12-06T07:30:00Z" },
        main_image: { value: [{ url: "https://assets-eu-01.kc-usercontent.com/x/callbus.jpg" }] },
        news_categories: { value: [{ name: "Mobilität und Infrastrukturen|Mobilità e Infrastrutture|Mubiltà y nfrastrutures" }] },
      },
    },
    {
      system: { language: "it" },
      elements: { title: { value: "Appuntamenti per i media dal 7 al 13 dicembre" }, url: { value: "appuntamenti" } },
    },
    {
      system: { language: "lld" },
      elements: { title: { value: "Scores ladines" }, url: { value: "scores-ladines" }, date: { value: null } },
    },
  ],
};

describe("KontentIngestor", () => {
  const ingestor = new KontentIngestor(async () => JSON.stringify(response));

  it("builds the public link per language and keeps title, summary, photo, date and category", async () => {
    const [callbus, ladin] = await ingestor.fetch({ url: "https://deliver.kontent.ai/test", scraperConfig: null });

    expect(callbus).toEqual({
      title: "CallBus a Valdaora, in un anno quasi 22.000 passeggeri",
      url: "https://news.provincia.bz.it/it/news/callbus-a-valdaora-in-un-anno-quasi-22-000-passeggeri",
      summary: "Oltre 11.600 corse per l’offerta di mobilità flessibile",
      imageUrl: "https://assets-eu-01.kc-usercontent.com/x/callbus.jpg",
      publishedAt: new Date("2026-12-06T07:30:00Z"),
      categories: ["Mobilità e Infrastrutture"],
    });
    expect(ladin?.url).toBe("https://news.provinzia.bz.it/lld/news/scores-ladines");
    expect(ladin?.publishedAt).toBeNull();
  });

  it("leaves out the weekly press calendar", async () => {
    const articles = await ingestor.fetch({ url: "https://deliver.kontent.ai/test", scraperConfig: null });
    expect(articles.map((article) => article.title)).not.toContain("Appuntamenti per i media dal 7 al 13 dicembre");
    expect(articles).toHaveLength(2);
  });
});
