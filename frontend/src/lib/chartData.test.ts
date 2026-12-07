import { describe, expect, it } from "vitest";
import {
  buildChartData,
  chartStartDay,
  intensityColor,
  percent,
  summarize,
  type DailyWeatherRow,
} from "./chartData";
import { addDays, formatDayLong, formatDayShort } from "./date";

const TODAY = "2026-12-07";

const weather = (day: string, avg: number | string | null, delta: number | string | null, cat: string | null = "stable"): DailyWeatherRow => ({
  day,
  pressure_avg: avg,
  pressure_delta: delta,
  pressure_cat: cat,
});

const empty = { today: TODAY, weather: [], entries: [], checkins: [] };

describe("addDays / day formatting", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(addDays("2026-12-07", 0)).toBe("2026-12-07");
  });

  it("is not affected by DST switches", () => {
    expect(addDays("2026-03-28", 1)).toBe("2026-03-29");
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    expect(addDays("2026-10-25", 1)).toBe("2026-10-26");
  });

  it("formats short and long labels", () => {
    expect(formatDayShort("2026-01-05")).toBe("05.01.");
    expect(formatDayLong("2026-01-05")).toBe("05.01.2026.");
  });
});

describe("buildChartData", () => {
  it("empty input: one null point per day, 30 past + 2 forecast", () => {
    const points = buildChartData(empty);
    expect(points).toHaveLength(32);
    expect(points[0].day).toBe(chartStartDay(TODAY));
    expect(points[0].day).toBe("2026-11-08");
    expect(points[29].day).toBe(TODAY);
    expect(points[31].day).toBe("2026-12-09");
    for (const p of points) {
      expect(p.pressure).toBeNull();
      expect(p.pressureDelta).toBeNull();
      expect(p.intensity).toBeNull();
      expect(p.headache).toBeNull();
      expect(p.pressureDrop).toBe(false);
    }
    expect(points.filter((p) => p.forecast).map((p) => p.day)).toEqual(["2026-12-08", "2026-12-09"]);
  });

  it("day without weather data stays null between days that have it", () => {
    const points = buildChartData({
      ...empty,
      weather: [weather("2026-12-05", 1015.24, 1.0), weather("2026-12-07", 1010, -4, "drop")],
    });
    const byDay = new Map(points.map((p) => [p.day, p]));
    expect(byDay.get("2026-12-05")!.pressure).toBe(1015.2);
    expect(byDay.get("2026-12-06")!.pressure).toBeNull();
    expect(byDay.get("2026-12-07")!.pressure).toBe(1010);
    expect(byDay.get("2026-12-07")!.pressureDrop).toBe(true);
  });

  it("null and non-numeric values become null; numeric strings are parsed", () => {
    const points = buildChartData({
      ...empty,
      weather: [
        weather("2026-12-01", null, null, null),
        weather("2026-12-02", "1012.46", "-3.04", "drop"),
        weather("2026-12-03", "abc", ""),
      ],
    });
    const byDay = new Map(points.map((p) => [p.day, p]));
    expect(byDay.get("2026-12-01")).toMatchObject({ pressure: null, pressureDelta: null, pressureDrop: false });
    expect(byDay.get("2026-12-02")).toMatchObject({ pressure: 1012.5, pressureDelta: -3, pressureDrop: true });
    expect(byDay.get("2026-12-03")).toMatchObject({ pressure: null, pressureDelta: null });
  });

  it("ignores rows outside the chart window", () => {
    const points = buildChartData({
      ...empty,
      weather: [weather("2026-10-01", 1000, 0), weather("2026-12-20", 1000, 0)],
      checkins: [{ day: "2026-10-01", had_headache: true }],
    });
    expect(points.every((p) => p.pressure === null && p.headache === null)).toBe(true);
  });

  it("uses the strongest headache of the day, by Podgorica calendar day", () => {
    const points = buildChartData({
      ...empty,
      entries: [
        { started_at: "2026-12-03T08:00:00Z", intensity: 4 },
        { started_at: "2026-12-03T15:00:00Z", intensity: 7 },
        // 23:30 UTC in winter is already 00:30 on Dec 4 in Podgorica
        { started_at: "2026-12-03T23:30:00Z", intensity: 2 },
      ],
    });
    const byDay = new Map(points.map((p) => [p.day, p]));
    expect(byDay.get("2026-12-03")).toMatchObject({ intensity: 7, headache: true });
    expect(byDay.get("2026-12-04")).toMatchObject({ intensity: 2, headache: true });
  });

  it("intensity 0 is still a headache day", () => {
    const points = buildChartData({ ...empty, entries: [{ started_at: "2026-12-02T10:00:00Z", intensity: 0 }] });
    expect(points.find((p) => p.day === "2026-12-02")).toMatchObject({ intensity: 0, headache: true });
  });

  it("check-ins mark confirmed days; an entry wins over a 'no headache' check-in", () => {
    const points = buildChartData({
      ...empty,
      entries: [{ started_at: "2026-12-02T10:00:00Z", intensity: 5 }],
      checkins: [
        { day: "2026-12-01", had_headache: false },
        { day: "2026-12-02", had_headache: false },
      ],
    });
    const byDay = new Map(points.map((p) => [p.day, p]));
    expect(byDay.get("2026-12-01")).toMatchObject({ headache: false, intensity: null });
    expect(byDay.get("2026-12-02")).toMatchObject({ headache: true, intensity: 5 });
    expect(byDay.get("2026-11-30")!.headache).toBeNull();
  });

  it("forecast days carry weather but never headache data", () => {
    const points = buildChartData({
      ...empty,
      weather: [weather("2026-12-08", 1005, -6, "drop")],
      checkins: [{ day: "2026-12-08", had_headache: true }],
    });
    const tomorrow = points.find((p) => p.day === "2026-12-08")!;
    expect(tomorrow).toMatchObject({ forecast: true, pressure: 1005, pressureDrop: true, headache: null });
  });

  it("supports a custom window", () => {
    const points = buildChartData({ ...empty, pastDays: 7, forecastDays: 0 });
    expect(points.map((p) => p.day)).toEqual([
      "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07",
    ]);
  });
});

describe("summarize", () => {
  it("empty chart: all zeros, no weather", () => {
    expect(summarize(buildChartData(empty))).toEqual({
      headacheDays: 0,
      knownDays: 0,
      dropKnown: 0,
      dropHeadache: 0,
      otherKnown: 0,
      otherHeadache: 0,
      hasWeather: false,
    });
  });

  it("splits confirmed days by pressure drop; unknown and forecast days are skipped", () => {
    const points = buildChartData({
      ...empty,
      weather: [
        weather("2026-12-01", 1010, -4, "drop"),
        weather("2026-12-02", 1006, -4, "drop"),
        weather("2026-12-03", 1007, 1),
        weather("2026-12-04", 1007, 0),
        weather("2026-12-05", 1002, -5, "drop"), // unknown day
        weather("2026-12-08", 1000, -7, "drop"), // forecast
      ],
      entries: [
        { started_at: "2026-12-01T10:00:00Z", intensity: 6 },
        { started_at: "2026-12-04T10:00:00Z", intensity: 3 },
      ],
      checkins: [
        { day: "2026-12-02", had_headache: false },
        { day: "2026-12-03", had_headache: false },
        { day: "2026-12-06", had_headache: false }, // no weather row
      ],
    });
    expect(summarize(points)).toEqual({
      headacheDays: 2,
      knownDays: 5,
      dropKnown: 2,
      dropHeadache: 1,
      otherKnown: 3,
      otherHeadache: 1,
      hasWeather: true,
    });
  });
});

describe("percent / intensityColor", () => {
  it("percent rounds and guards division by zero", () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(0, 5)).toBe(0);
    expect(percent(0, 0)).toBeNull();
  });

  it("colour gets darker with intensity", () => {
    expect(intensityColor(0)).toBe(intensityColor(3));
    expect(intensityColor(4)).toBe(intensityColor(6));
    expect(intensityColor(7)).toBe(intensityColor(10));
    expect(new Set([intensityColor(2), intensityColor(5), intensityColor(9)]).size).toBe(3);
  });
});
