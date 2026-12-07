import type { Option } from "../lib/options";

type Props = {
  legend: string;
  hint?: string;
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
  error?: string;
};

/** Multi-select chips (aria-pressed toggle buttons) inside a fieldset. */
export function ChipGroup({ legend, hint, options, selected, onChange, error }: Props) {
  const toggle = (code: string) =>
    onChange(selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code]);

  return (
    <fieldset className="chip-group">
      <legend>{legend}</legend>
      {hint && <p className="chip-hint">{hint}</p>}
      <div className="chips">
        {options.map((o) => (
          <button
            key={o.code}
            type="button"
            className="chip"
            aria-pressed={selected.includes(o.code)}
            onClick={() => toggle(o.code)}
          >
            {o.label}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
    </fieldset>
  );
}
