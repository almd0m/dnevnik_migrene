import { clampIntensity, intensityLabel, intensityTone } from "../../lib/intensity";

type Props = { value: number; onChange: (v: number) => void; variant: "hero" | "compact"; error?: string };

/** − / + stepper for the 0-10 pain scale. "hero" adds the label and the 10 bars. */
export function IntensityPicker({ value, onChange, variant, error }: Props) {
  const tone = intensityTone(value);
  const step = (d: number) => onChange(clampIntensity(value + d));

  const minus = (
    <button type="button" className="round-button" onClick={() => step(-1)} disabled={value <= 0} aria-label="Manje">
      −
    </button>
  );
  const plus = (
    <button type="button" className="round-button" onClick={() => step(1)} disabled={value >= 10} aria-label="Više">
      +
    </button>
  );

  if (variant === "compact") {
    return (
      <div className="field-group">
        <span className="field-label" id="intensity-label">
          Jačina
        </span>
        <div className={`intensity-compact tone-${tone}`} role="group" aria-labelledby="intensity-label">
          {minus}
          <output className="intensity-compact-value" aria-live="polite">
            {value}
            <span> / 10</span>
          </output>
          {plus}
        </div>
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  return (
    <section className={`card intensity-hero tone-${tone}`} aria-labelledby="intensity-title">
      <div className="eyebrow" id="intensity-title">
        KOLIKO JAKO BOLI?
      </div>
      <div className="intensity-row">
        {minus}
        <output key={value} className="intensity-value a-pop" aria-live="polite">
          <span className="intensity-number">{value}</span>
          <span className="intensity-word">{intensityLabel(value)}</span>
        </output>
        {plus}
      </div>
      <div className="intensity-bars" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={i < value ? "on" : undefined} />
        ))}
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
