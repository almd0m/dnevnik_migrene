import { useState } from "react";
import { buildMedication, COMMON_MEDICATIONS, parseMedication, type MedicationChoice } from "../../lib/medication";

/**
 * Lijek: chips for common medicines, "Ništa", and "Drugo…" with free text.
 * The stored value is the medication column text; the choice is kept locally so
 * typing in "Drugo" is not re-parsed on every key.
 */
export function MedicationPicker({ initial, onChange }: { initial: string; onChange: (text: string) => void }) {
  const [choice, setChoice] = useState<MedicationChoice>(() => parseMedication(initial));
  const [showOther, setShowOther] = useState(choice.other !== "");

  const update = (next: MedicationChoice) => {
    setChoice(next);
    onChange(buildMedication(next) ?? "");
  };

  return (
    <fieldset className="chip-group">
      <legend>Lijek</legend>
      <div className="chips">
        {COMMON_MEDICATIONS.map((m) => {
          const on = choice.picked.includes(m);
          return (
            <button
              key={m}
              type="button"
              className="chip"
              aria-pressed={on}
              onClick={() =>
                update({
                  ...choice,
                  none: false,
                  picked: on ? choice.picked.filter((x) => x !== m) : [...choice.picked, m],
                })
              }
            >
              {m}
            </button>
          );
        })}
        <button
          type="button"
          className="chip"
          aria-pressed={choice.none}
          onClick={() => {
            setShowOther(false);
            update({ picked: [], other: "", none: !choice.none });
          }}
        >
          Ništa
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={showOther}
          aria-expanded={showOther}
          onClick={() => {
            if (showOther) update({ ...choice, other: "" });
            setShowOther(!showOther);
          }}
        >
          Drugo…
        </button>
      </div>
      {showOther && (
        <label className="field field-inline">
          <span className="visually-hidden">Drugi lijek</span>
          <input
            placeholder="Npr. Sumatriptan 50 mg"
            value={choice.other}
            onChange={(e) => update({ ...choice, none: false, other: e.target.value })}
          />
        </label>
      )}
    </fieldset>
  );
}
