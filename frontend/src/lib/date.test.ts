import { describe, expect, it } from "vitest";
import { formatDuration, podgoricaDay, todayPodgorica } from "./date";

const day = (iso: string) => podgoricaDay(new Date(iso));

describe("podgoricaDay", () => {
  it("summer (UTC+2): day changes at 22:00 UTC", () => {
    expect(day("2026-07-15T21:59:59Z")).toBe("2026-07-15");
    expect(day("2026-07-15T22:00:00Z")).toBe("2026-07-16");
  });

  it("winter (UTC+1): day changes at 23:00 UTC", () => {
    expect(day("2026-01-15T22:59:59Z")).toBe("2026-01-15");
    expect(day("2026-01-15T23:00:00Z")).toBe("2026-01-16");
  });

  it("UTC midnight is already the next local day", () => {
    expect(day("2026-01-15T00:00:00Z")).toBe("2026-01-15");
    expect(day("2026-07-15T00:00:00Z")).toBe("2026-07-15");
    expect(day("2026-12-31T23:30:00Z")).toBe("2027-01-01");
  });

  it("spring forward on 2026-03-29 (01:00 UTC)", () => {
    expect(day("2026-03-29T00:59:59Z")).toBe("2026-03-29");
    expect(day("2026-03-29T01:00:00Z")).toBe("2026-03-29");
    // after the switch the day ends at 22:00 UTC
    expect(day("2026-03-29T21:59:59Z")).toBe("2026-03-29");
    expect(day("2026-03-29T22:00:00Z")).toBe("2026-03-30");
    // before the switch the previous day ended at 23:00 UTC
    expect(day("2026-03-28T22:59:59Z")).toBe("2026-03-28");
    expect(day("2026-03-28T23:00:00Z")).toBe("2026-03-29");
  });

  it("fall back on 2026-10-25 (01:00 UTC)", () => {
    expect(day("2026-10-25T00:59:59Z")).toBe("2026-10-25");
    expect(day("2026-10-25T01:00:00Z")).toBe("2026-10-25");
    // after the switch the day ends at 23:00 UTC
    expect(day("2026-10-25T22:59:59Z")).toBe("2026-10-25");
    expect(day("2026-10-25T23:00:00Z")).toBe("2026-10-26");
    // before the switch the previous day ended at 22:00 UTC
    expect(day("2026-10-24T21:59:59Z")).toBe("2026-10-24");
    expect(day("2026-10-24T22:00:00Z")).toBe("2026-10-25");
  });

  it("always zero-pads to YYYY-MM-DD", () => {
    expect(day("2026-01-05T10:00:00Z")).toBe("2026-01-05");
    expect(day("2026-01-05T10:00:00Z")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("todayPodgorica uses the given instant", () => {
    expect(todayPodgorica(new Date("2026-07-15T22:30:00Z"))).toBe("2026-07-16");
  });
});

describe("formatDuration", () => {
  it("formats minutes, hours and ongoing", () => {
    expect(formatDuration(null)).toBe("još traje");
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(90)).toBe("1 h 30 min");
  });
});
