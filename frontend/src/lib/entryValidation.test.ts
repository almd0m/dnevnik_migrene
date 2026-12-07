import { describe, expect, it } from "vitest";
import { validateEntry, type EntryInput } from "./entryValidation";

const now = new Date("2026-11-22T12:00:00Z");

const valid: EntryInput = {
  startedAt: new Date("2026-11-22T09:00:00Z"),
  ongoing: false,
  durationMinutes: "90",
  intensity: 6,
  symptoms: ["nausea", "photophobia"],
  triggers: ["stress"],
};

const check = (patch: Partial<EntryInput>) => validateEntry({ ...valid, ...patch }, now);

describe("validateEntry", () => {
  it("accepts a valid entry", () => {
    expect(check({})).toEqual({});
  });

  it("accepts intensity bounds 0 and 10", () => {
    expect(check({ intensity: 0 })).toEqual({});
    expect(check({ intensity: 10 })).toEqual({});
  });

  it.each([-1, 11, 5.5, Number.NaN])("rejects intensity %s", (intensity) => {
    expect(check({ intensity }).intensity).toBeDefined();
  });

  it.each(["0", "-5", "12.5", "", "  ", "abc"])("rejects duration %j", (durationMinutes) => {
    expect(check({ durationMinutes }).durationMinutes).toBeDefined();
  });

  it("accepts ongoing without duration", () => {
    expect(check({ ongoing: true, durationMinutes: "" })).toEqual({});
  });

  it("rejects a start in the future", () => {
    expect(check({ startedAt: new Date("2026-11-22T13:00:00Z") }).startedAt).toBeDefined();
  });

  it("tolerates small clock skew", () => {
    expect(check({ startedAt: new Date("2026-11-22T12:00:30Z") })).toEqual({});
  });

  it("accepts past dates", () => {
    expect(check({ startedAt: new Date("2025-01-01T08:00:00Z") })).toEqual({});
  });

  it("rejects missing or invalid start", () => {
    expect(check({ startedAt: null }).startedAt).toBeDefined();
    expect(check({ startedAt: new Date("not a date") }).startedAt).toBeDefined();
  });

  it("rejects unknown symptom or trigger codes", () => {
    expect(check({ symptoms: ["headache"] }).symptoms).toBeDefined();
    expect(check({ triggers: ["moon"] }).triggers).toBeDefined();
  });
});
