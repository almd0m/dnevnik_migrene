import { describe, expect, it } from "vitest";
import type { ChartSummary } from "./chartData";
import { patternText } from "./pattern";

const base: ChartSummary = {
  headacheDays: 0,
  knownDays: 0,
  dropKnown: 0,
  dropHeadache: 0,
  otherKnown: 0,
  otherHeadache: 0,
  hasWeather: true,
};

describe("patternText", () => {
  it("no confirmed days", () => {
    expect(patternText(base)).toMatch(/Još nema potvrđenih dana/);
  });

  it("drop days clearly worse (same numbers as the design example)", () => {
    const s = { ...base, headacheDays: 6, knownDays: 30, dropKnown: 12, dropHeadache: 4, otherKnown: 18, otherHeadache: 2 };
    expect(patternText(s)).toBe(
      "Kad pritisak padne 3 hPa ili više, glavobolja ti dolazi 3 puta češće: 4 od 12 dana, a inače 2 od 18.",
    );
  });

  it("non-integer ratio uses a decimal comma", () => {
    const s = { ...base, knownDays: 20, dropKnown: 10, dropHeadache: 5, otherKnown: 10, otherHeadache: 2 };
    expect(patternText(s)).toMatch(/2,5 puta češće/);
  });

  it("no clear influence", () => {
    const s = { ...base, knownDays: 20, dropKnown: 10, dropHeadache: 2, otherKnown: 10, otherHeadache: 2 };
    expect(patternText(s)).toMatch(/nema jasan uticaj: 2 od 10 dana, a inače 2 od 10/);
  });

  it("drop days rarer", () => {
    const s = { ...base, knownDays: 20, dropKnown: 10, dropHeadache: 1, otherKnown: 10, otherHeadache: 5 };
    expect(patternText(s)).toMatch(/rjeđe nego inače/);
  });

  it("headaches only on drop days", () => {
    const s = { ...base, knownDays: 20, dropKnown: 5, dropHeadache: 3, otherKnown: 15, otherHeadache: 0 };
    expect(patternText(s)).toMatch(/a inače ne: 3 od 5 dana, a inače 0 od 15/);
  });

  it("no drop days in the period / no weather", () => {
    expect(patternText({ ...base, knownDays: 10, headacheDays: 2, otherKnown: 10, otherHeadache: 2 })).toMatch(
      /nije bilo potvrđenih dana sa padom/,
    );
    expect(patternText({ ...base, knownDays: 10, headacheDays: 2, hasWeather: false })).toMatch(
      /još nema vremenskih podataka/,
    );
  });
});
