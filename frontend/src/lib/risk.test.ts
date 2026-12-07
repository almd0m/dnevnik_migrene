import { describe, expect, it } from "vitest";
import { formatProbability, riskClass, riskLabel } from "./risk";

describe("riskLabel / riskClass", () => {
  it("maps levels", () => {
    expect(riskLabel("low")).toBe("Nizak");
    expect(riskLabel("medium")).toBe("Umjeren");
    expect(riskLabel("high")).toBe("Visok");
    expect(riskLabel(null)).toBe("Nepoznat");
    expect(riskClass("high")).toBe("high");
    expect(riskClass(null)).toBe("none");
  });
});

describe("formatProbability", () => {
  it("rounds to whole percent", () => {
    expect(formatProbability(0.667)).toBe("67 %");
    expect(formatProbability(0.25)).toBe("25 %");
    expect(formatProbability(0)).toBe("0 %");
    expect(formatProbability(1)).toBe("100 %");
  });

  it("accepts numeric strings from Postgres numeric", () => {
    expect(formatProbability("0.412")).toBe("41 %");
  });

  it("returns null when there is no probability", () => {
    expect(formatProbability(null)).toBeNull();
    expect(formatProbability("abc")).toBeNull();
  });
});
