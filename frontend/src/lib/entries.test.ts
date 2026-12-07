import { describe, expect, it } from "vitest";
import {
  emptyFormValues,
  entryToFormValues,
  formValuesToPayload,
  optionLabel,
  type HeadacheEntry,
} from "./entries";
import { SYMPTOMS } from "./options";

const entry: HeadacheEntry = {
  id: "e1",
  started_at: "2026-12-03T14:30:00.000Z",
  duration_minutes: 90,
  intensity: 7,
  symptoms: ["nausea", "aura"],
  triggers: ["stress"],
  medication: "Ibuprofen",
  note: "Poslije posla",
};

describe("entryToFormValues / formValuesToPayload", () => {
  it("round-trips an entry unchanged", () => {
    const values = entryToFormValues(entry);
    const { id: _id, ...expected } = entry;
    expect(formValuesToPayload(values, new Date(values.startedAt))).toEqual(expected);
  });

  it("ongoing entry: null duration <-> checked box and empty field", () => {
    const values = entryToFormValues({ ...entry, duration_minutes: null });
    expect(values.ongoing).toBe(true);
    expect(values.duration).toBe("");
    expect(formValuesToPayload(values, new Date(values.startedAt)).duration_minutes).toBeNull();
  });

  it("ongoing wins over a leftover duration value", () => {
    const values = { ...entryToFormValues(entry), ongoing: true, duration: "45" };
    expect(formValuesToPayload(values, new Date(values.startedAt)).duration_minutes).toBeNull();
  });

  it("null text fields become empty inputs; blank inputs are saved as null", () => {
    const values = entryToFormValues({ ...entry, medication: null, note: null });
    expect(values.medication).toBe("");
    expect(values.note).toBe("");
    const payload = formValuesToPayload(
      { ...values, medication: "   ", note: "\n" },
      new Date(values.startedAt),
    );
    expect(payload.medication).toBeNull();
    expect(payload.note).toBeNull();
  });

  it("trims text and duration", () => {
    const values = { ...entryToFormValues(entry), duration: " 30 ", medication: " Aspirin " };
    const payload = formValuesToPayload(values, new Date(values.startedAt));
    expect(payload.duration_minutes).toBe(30);
    expect(payload.medication).toBe("Aspirin");
  });

  it("empty form starts at the given time with defaults", () => {
    const values = emptyFormValues(new Date(2026, 11, 7, 9, 5));
    expect(values).toEqual({
      startedAt: "2026-12-07T09:05",
      ongoing: false,
      duration: "",
      intensity: 5,
      symptoms: [],
      triggers: [],
      medication: "",
      note: "",
    });
  });
});

describe("optionLabel", () => {
  it("maps known codes and keeps unknown ones", () => {
    expect(optionLabel(SYMPTOMS, "nausea")).toBe("Mučnina");
    expect(optionLabel(SYMPTOMS, "legacy_code")).toBe("legacy_code");
  });
});
