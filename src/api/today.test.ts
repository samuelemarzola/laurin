import { describe, expect, it } from "vitest";
import { shapeTraffic, shapeWeather } from "./today.js";

const station = (id: number, date: string, name: string, code = "a") => ({
  Id: id,
  Date: date,
  CityName: name,
  WeatherCode: code,
  WeatherDesc: code === "a" ? "Sereno" : "Nuvoloso",
  MinTemp: -4,
  MaxTemp: 8,
});

describe("shapeWeather", () => {
  it("keeps today's towns only and pairs Italian and German names", () => {
    const italian = {
      Date: "2026-12-06T10:00:00",
      Conditions: [{ Title: "Soleggiato e freddo ", WeatherDesc: "Tempo molto soleggiato." }],
      Stationdata: [station(3, "2026-12-06T10:00:00", "Bolzano"), station(3, "2026-12-07T10:00:00", "Bolzano", "c")],
    };
    const german = {
      Date: "2026-12-06T10:00:00",
      Conditions: [{ Title: "Sonnig und kalt", WeatherDesc: "Sehr sonnig." }],
      Stationdata: [station(3, "2026-12-06T10:00:00", "Bozen")],
    };

    const weather = shapeWeather(italian, german);

    expect(weather?.title).toEqual({ it: "Soleggiato e freddo", de: "Sonnig und kalt" });
    expect(weather?.cities).toHaveLength(1);
    expect(weather?.cities[0]).toMatchObject({ name: { it: "Bolzano", de: "Bozen" }, code: "a", min: -4, max: 8 });
  });

  it("gives up without a bulletin", () => {
    expect(shapeWeather({ Date: "", Conditions: [], Stationdata: [] }, { Date: "", Conditions: [], Stationdata: [] })).toBeNull();
  });
});

const message = (overrides: Record<string, unknown>) => ({
  properties: {
    MESSAGE_ID: 1,
    BEGIN_DATE: "2026-12-01Z",
    END_DATE: null,
    MESSAGE_HEADER_I: "Passo Furcia",
    MESSAGE_HEADER_D: "Furkelpass",
    MSG_LOCATION_I: "A Valdaora CHIUSURA al traffico.",
    MSG_LOCATION_D: "In Olang SPERRE.",
    MESSAGE_BODY_I: "None",
    MESSAGE_BODY_D: null,
    TIPO_SUBCODE: "SPERRE",
    MESSAGEGRAD_ID: "3",
    ZONE_I: "Val Pusteria",
    ZONE_D: "Pustertal",
    ...overrides,
  },
});

describe("shapeTraffic", () => {
  const now = new Date("2026-12-06T12:00:00Z");

  it("keeps messages in force today, most serious first, transport tagged as such", () => {
    const current = {
      features: [
        message({ MESSAGE_ID: 1, MESSAGEGRAD_ID: "4", TIPO_SUBCODE: "VORSICHT", MSG_LOCATION_I: "Attenzione ghiaccio.", MSG_LOCATION_D: "Achtung Glatteis." }),
        message({ MESSAGE_ID: 2, MESSAGEGRAD_ID: "3" }),
        message({ MESSAGE_ID: 3, BEGIN_DATE: "2026-12-20Z" }),
        message({ MESSAGE_ID: 4, END_DATE: "2026-12-05Z" }),
      ],
    };
    const transport = { features: [message({ MESSAGE_ID: 5, MESSAGEGRAD_ID: "3", TIPO_SUBCODE: "INFORMATION" })] };
    const roadworks = { features: [message({ MESSAGE_ID: 6 }), message({ MESSAGE_ID: 7, END_DATE: "2026-11-30Z" })] };

    const traffic = shapeTraffic(current, transport, roadworks, now);

    expect(traffic.items.map((item) => item.id)).toEqual(["2", "5", "1"]);
    expect(traffic.items.map((item) => item.kind)).toEqual(["closure", "transport", "info"]);
    expect(traffic.items[0]?.text).toEqual({ it: "A Valdaora CHIUSURA al traffico.", de: "In Olang SPERRE." });
    expect(traffic.roadworks).toBe(1);
  });

  it("reads a closure from the text when the code does not say so", () => {
    const current = { features: [message({ TIPO_SUBCODE: "INFORMATION", MSG_LOCATION_I: "La strada è CHIUSA.", MSG_LOCATION_D: "Die Straße ist zu." })] };
    const traffic = shapeTraffic(current, { features: [] }, { features: [] }, now);
    expect(traffic.items[0]?.kind).toBe("closure");
  });
});
