import { describe, expect, it } from "vitest";
import { durationValues, startFor } from "./entryChoices";
import {
  firstName,
  formatDayHuman,
  formatMonthTitle,
  formatSigned,
  formatTime,
  greeting,
  initials,
  timeAgo,
  weekdayName,
} from "./format";
import { intensityLabel, intensityTone } from "./intensity";
import { buildMedication, NO_MEDICATION, parseMedication } from "./medication";
import { buildOutlook, dropWarning, trendArrow } from "./outlook";
import type { RiskRow } from "./risk";
import { currentConditions, humidityLabel, pressureTrend, type HourlyReading } from "./weatherNow";

describe("format", () => {
  it("Montenegrin day and month names", () => {
    expect(weekdayName("2026-12-07")).toBe("Ponedjeljak");
    expect(formatDayHuman("2026-11-29")).toBe("Nedjelja, 29. novembar");
    expect(formatDayHuman("2026-11-30")).toBe("Ponedjeljak, 30. novembar");
    expect(formatMonthTitle(2026, 11)).toBe("Novembar 2026");
  });

  it("time and greeting in Podgorica", () => {
    expect(formatTime("2026-12-07T18:24:00Z")).toBe("19:24");
    expect(formatTime("2026-07-07T18:24:00Z")).toBe("20:24");
    expect(greeting(7)).toBe("Dobro jutro");
    expect(greeting(13)).toBe("Dobar dan");
    expect(greeting(20)).toBe("Dobro veče");
    expect(greeting(2)).toBe("Dobro veče");
  });

  it("numbers, signs and relative time", () => {
    expect(formatSigned(0.4)).toBe("+0,4");
    expect(formatSigned(-5.2)).toBe("−5,2");
    expect(formatSigned(0.01)).toBe("±0,0");
    const now = new Date("2026-12-07T19:17:00Z");
    expect(timeAgo("2026-12-07T19:05:00Z", now)).toBe("prije 12 min");
    expect(timeAgo("2026-12-07T16:05:00Z", now)).toBe("prije 3 h");
    expect(timeAgo("2026-12-07T19:16:30Z", now)).toBe("upravo sad");
  });

  it("initials and first name", () => {
    expect(initials("Almedin Mekić")).toBe("AM");
    expect(initials("ana@primjer.me")).toBe("AN");
    expect(initials("")).toBe("?");
    expect(firstName("Almedin Mekić")).toBe("Almedin");
    expect(firstName("  ")).toBeNull();
  });
});

describe("intensity", () => {
  it("labels and tones follow the design scale", () => {
    expect([0, 2, 5, 7, 9].map(intensityLabel)).toEqual(["Bez bola", "Blago", "Umjereno", "Jako", "Nepodnošljivo"]);
    expect([3, 4, 6, 7].map(intensityTone)).toEqual(["calm", "warn", "warn", "pain"]);
  });
});

describe("medication chips", () => {
  it("round-trips picked chips and free text", () => {
    const text = buildMedication({ picked: ["Kafetin", "Ibuprofen"], other: " Sumatriptan ", none: false });
    expect(text).toBe("Ibuprofen, Kafetin, Sumatriptan");
    expect(parseMedication(text)).toEqual({ picked: ["Ibuprofen", "Kafetin"], other: "Sumatriptan", none: false });
  });

  it("'Ništa' and empty", () => {
    expect(buildMedication({ picked: [], other: "", none: true })).toBe(NO_MEDICATION);
    expect(parseMedication(NO_MEDICATION).none).toBe(true);
    expect(buildMedication({ picked: [], other: "  ", none: false })).toBeNull();
    expect(parseMedication(null)).toEqual({ picked: [], other: "", none: false });
    expect(parseMedication("Ibuprofen 400 mg")).toEqual({ picked: [], other: "Ibuprofen 400 mg", none: false });
  });
});

describe("entry choices", () => {
  it("start times", () => {
    const now = new Date(2026, 11, 7, 19, 24);
    expect(startFor("now", now)).toBe("2026-12-07T19:24");
    expect(startFor("hour_ago", now)).toBe("2026-12-07T18:24");
    expect(startFor("morning", now)).toBe("2026-12-07T08:00");
    expect(startFor("morning", new Date(2026, 11, 7, 6, 30))).toBe("2026-12-07T06:30");
  });

  it("duration ranges become whole minutes", () => {
    expect(durationValues("ongoing", "45")).toEqual({ ongoing: true, duration: "" });
    expect(durationValues("1to2h", "")).toEqual({ ongoing: false, duration: "90" });
    expect(durationValues("exact", "45")).toEqual({ ongoing: false, duration: "45" });
  });
});

describe("outlook", () => {
  const risk = (day: string, level: RiskRow["level"]): RiskRow => ({
    day,
    level,
    probability: null,
    factor: null,
    category: null,
    explanation: "",
    personalized: false,
    known_days: 0,
  });

  it("joins get_risk days with daily weather", () => {
    const days = buildOutlook(
      [risk("2026-12-07", "low"), risk("2026-12-08", "medium")],
      [
        { day: "2026-12-07", pressure_avg: "1016.2", pressure_delta: "0.4", pressure_cat: "stable" },
        { day: "2026-12-08", pressure_avg: 1011, pressure_delta: -5.2, pressure_cat: "drop" },
      ],
      "2026-12-07",
    );
    expect(days.map((d) => [d.label, d.level, d.pressure, d.trend])).toEqual([
      ["Danas", "low", 1016.2, "stable"],
      ["Sjutra", "medium", 1011, "drop"],
    ]);
    expect(dropWarning(days)).toBe("Sjutra se najavljuje pad pritiska od 5,2 hPa. Ponesi lijek i spavaj na vrijeme.");
  });

  it("days without weather and without drops", () => {
    const days = buildOutlook([risk("2026-12-09", null)], [], "2026-12-07");
    expect(days[0]).toMatchObject({ label: "Srijeda", pressure: null, trend: null });
    expect(dropWarning(days)).toBeNull();
    expect(trendArrow(-2)).toBe("↘");
    expect(trendArrow(0.4)).toBe("→");
    expect(trendArrow(2)).toBe("↗");
  });
});

describe("current conditions", () => {
  const r = (time: string, p: number, t: number, h = 60): HourlyReading => ({
    time,
    pressure_msl: p,
    temperature_2m: t,
    relative_humidity_2m: h,
    fetched_at: "2026-12-07T19:05:00Z",
  });

  it("newest past reading and change against 24 h earlier; forecast rows ignored", () => {
    const now = new Date("2026-12-07T19:30:00Z");
    const c = currentConditions(
      [r("2026-12-07T20:00:00Z", 999, 0), r("2026-12-07T19:00:00Z", 1016, 9), r("2026-12-06T19:00:00Z", 1015.6, 10)],
      now,
    );
    expect(c).toMatchObject({ pressure: 1016, temperature: 9, humidity: 60 });
    expect(c?.pressureChange24h).toBeCloseTo(0.4);
    expect(c?.temperatureChange24h).toBeCloseTo(-1);
  });

  it("no readings / no reading 24 h earlier", () => {
    expect(currentConditions([], new Date())).toBeNull();
    const c = currentConditions([r("2026-12-07T19:00:00Z", 1016, 9)], new Date("2026-12-07T19:30:00Z"));
    expect(c?.pressureChange24h).toBeNull();
  });

  it("labels use the risk_params thresholds", () => {
    expect([pressureTrend(-3), pressureTrend(2.9), pressureTrend(3), pressureTrend(null)]).toEqual([
      "pada",
      "stabilan",
      "raste",
      null,
    ]);
    expect([humidityLabel(80), humidityLabel(79), humidityLabel(null)]).toEqual(["visoka", "uobičajena", null]);
  });
});
