import { describe, expect, it } from "vitest";
import {
  buildMonth,
  compareMonths,
  daysInMonth,
  monthOf,
  monthStats,
  shiftMonth,
  type CalendarDay,
} from "./calendar";

const TODAY = "2026-12-07";
const days = (cells: ReturnType<typeof buildMonth>) => cells.filter((c): c is CalendarDay => c !== null);

describe("buildMonth", () => {
  it("empty month: Monday-first padding, every past day unknown, later days future", () => {
    const cells = buildMonth({ year: 2026, month: 12 }, TODAY, [], []);
    // 1 Dec 2026 is a Tuesday -> one empty cell
    expect(cells[0]).toBeNull();
    expect(cells[1]).not.toBeNull();
    const ds = days(cells);
    expect(ds).toHaveLength(31);
    expect(ds.slice(0, 7).every((d) => d.status === "unknown")).toBe(true);
    expect(ds.slice(7).every((d) => d.status === "future")).toBe(true);
    expect(ds.find((d) => d.isToday)?.day).toBe(TODAY);
    expect(ds.every((d) => d.intensity === null)).toBe(true);
  });

  it("month starting on Sunday gets six empty cells; February has 28 days", () => {
    const cells = buildMonth({ year: 2026, month: 2 }, TODAY, [], []);
    expect(cells.slice(0, 6).every((c) => c === null)).toBe(true);
    expect(cells[6]?.day).toBe("2026-02-01");
    expect(days(cells)).toHaveLength(28);
  });

  it("days without data are 'unknown'; check-ins and entries set the status", () => {
    const cells = days(
      buildMonth(
        { year: 2026, month: 11 },
        TODAY,
        [
          { day: "2026-11-02", had_headache: false },
          { day: "2026-11-03", had_headache: true }, // headache day without an entry
          { day: "2026-11-04", had_headache: true },
        ],
        [
          { started_at: "2026-11-04T08:00:00Z", intensity: 4 },
          { started_at: "2026-11-04T18:00:00Z", intensity: 7 },
        ],
      ),
    );
    const byDay = new Map(cells.map((c) => [c.day, c]));
    expect(byDay.get("2026-11-01")?.status).toBe("unknown");
    expect(byDay.get("2026-11-02")?.status).toBe("clear");
    expect(byDay.get("2026-11-03")).toMatchObject({ status: "headache", intensity: null });
    expect(byDay.get("2026-11-04")).toMatchObject({ status: "headache", intensity: 7 });
    expect(byDay.get("2026-11-30")?.status).toBe("unknown");
  });

  it("an entry counts on its Europe/Podgorica day, not the UTC day", () => {
    // 30 Nov 23:30 UTC = 1 Dec 00:30 in Podgorica (UTC+1 in winter)
    const dec = days(buildMonth({ year: 2026, month: 12 }, TODAY, [], [{ started_at: "2026-11-30T23:30:00Z", intensity: 6 }]));
    expect(dec[0]).toMatchObject({ day: "2026-12-01", status: "headache", intensity: 6 });
    const nov = days(buildMonth({ year: 2026, month: 11 }, TODAY, [], [{ started_at: "2026-11-30T23:30:00Z", intensity: 6 }]));
    expect(nov.find((d) => d.day === "2026-11-30")?.status).toBe("unknown");

    // summer: 31 Jul 22:30 UTC = 1 Aug 00:30 (UTC+2)
    const aug = days(buildMonth({ year: 2026, month: 8 }, TODAY, [], [{ started_at: "2026-07-31T22:30:00Z", intensity: 3 }]));
    expect(aug[0]).toMatchObject({ day: "2026-08-01", status: "headache" });
  });

  it("a future day stays 'future' even with a check-in row", () => {
    const ds = days(buildMonth({ year: 2026, month: 12 }, TODAY, [{ day: "2026-12-08", had_headache: false }], []));
    expect(ds.find((d) => d.day === "2026-12-08")?.status).toBe("future");
  });
});

describe("monthStats", () => {
  it("empty month", () => {
    expect(monthStats({ year: 2026, month: 11 }, [], [])).toEqual({
      headacheDays: 0,
      entryCount: 0,
      averageIntensity: null,
      topTrigger: null,
    });
  });

  it("counts distinct headache days, average intensity and the most common trigger", () => {
    const s = monthStats(
      { year: 2026, month: 11 },
      [
        { day: "2026-11-02", had_headache: true }, // headache without entry
        { day: "2026-11-05", had_headache: true }, // also has an entry -> counted once
        { day: "2026-11-06", had_headache: false },
        { day: "2026-10-31", had_headache: true }, // other month
      ],
      [
        { started_at: "2026-11-05T10:00:00Z", intensity: 4, triggers: ["stress", "poor_sleep"] },
        { started_at: "2026-11-05T19:00:00Z", intensity: 6, triggers: ["poor_sleep"] },
        { started_at: "2026-11-20T10:00:00Z", intensity: 8, triggers: ["alcohol"] },
        { started_at: "2026-12-01T10:00:00Z", intensity: 10, triggers: ["alcohol", "alcohol"] }, // other month
      ],
    );
    expect(s.headacheDays).toBe(3); // 2nd, 5th, 20th
    expect(s.entryCount).toBe(3);
    expect(s.averageIntensity).toBeCloseTo(6);
    expect(s.topTrigger).toBe("poor_sleep");
  });

  it("ties go to the trigger listed first in the form", () => {
    const s = monthStats({ year: 2026, month: 11 }, [], [
      { started_at: "2026-11-05T10:00:00Z", intensity: 5, triggers: ["alcohol"] },
      { started_at: "2026-11-06T10:00:00Z", intensity: 5, triggers: ["stress"] },
    ]);
    expect(s.topTrigger).toBe("stress");
  });

  it("uses the Podgorica day at the month boundary", () => {
    const entries = [{ started_at: "2026-11-30T23:30:00Z", intensity: 5 }];
    expect(monthStats({ year: 2026, month: 11 }, [], entries).entryCount).toBe(0);
    expect(monthStats({ year: 2026, month: 12 }, [], entries)).toMatchObject({ entryCount: 1, headacheDays: 1 });
  });
});

describe("month helpers", () => {
  it("shift across years and compare", () => {
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(compareMonths({ year: 2026, month: 11 }, { year: 2026, month: 12 })).toBeLessThan(0);
    expect(monthOf("2026-12-07")).toEqual({ year: 2026, month: 12 });
    expect(daysInMonth({ year: 2028, month: 2 })).toBe(29);
  });
});
