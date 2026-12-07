import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { ChipGroup } from "../components/ChipGroup";
import { IntensityPicker } from "../components/entry/IntensityPicker";
import { MedicationPicker } from "../components/entry/MedicationPicker";
import { useEntryForm } from "../components/entry/useEntryForm";
import { Icon } from "../components/Icon";
import { toDateTimeLocalValue } from "../lib/date";
import { emptyFormValues } from "../lib/entries";
import {
  DURATION_CHOICES,
  durationValues,
  START_CHOICES,
  startFor,
  type DurationChoice,
  type StartChoice,
} from "../lib/entryChoices";
import { AUTO_TRIGGERS, SYMPTOMS, TRIGGERS } from "../lib/options";
import { supabase } from "../lib/supabase";
import { useRisk } from "../risk/RiskProvider";

export function NewEntry() {
  const { session } = useAuth();
  const { reload: reloadRisk } = useRisk();
  const navigate = useNavigate();
  const [openedAt] = useState(() => new Date());
  const { values, set, setValues, errors, validate } = useEntryForm({
    ...emptyFormValues(openedAt),
    ongoing: true, // "Još traje" is the default answer
  });
  const [start, setStart] = useState<StartChoice>("now");
  const [duration, setDuration] = useState<DurationChoice>("ongoing");
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function pickStart(choice: StartChoice) {
    setStart(choice);
    if (choice !== "custom") set("startedAt", startFor(choice, new Date()));
  }

  function pickDuration(choice: DurationChoice) {
    setDuration(choice);
    setValues((v) => ({ ...v, ...durationValues(choice, v.duration) }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // "Sad" means the moment of saving, not of opening the form.
    const payload = validate(start === "now" ? { startedAt: toDateTimeLocalValue(new Date()) } : {});
    if (!payload) return;
    setSaving(true);
    setSubmitError(null);
    // Only headache_entries is written; the DB trigger marks the day in daily_checkins.
    const { error } = await supabase.from("headache_entries").insert({ ...payload, user_id: session!.user.id });
    setSaving(false);
    if (error) {
      setSubmitError(`Čuvanje nije uspjelo: ${error.message}`);
      return;
    }
    reloadRisk();
    navigate("/");
  }

  const triggerOptions = TRIGGERS.filter((o) => !AUTO_TRIGGERS.has(o.code) || values.triggers.includes(o.code));

  return (
    <form id="entry-form" className="entry-page" onSubmit={handleSubmit} noValidate>
      <header className="entry-head">
        <Link to="/" className="back-button m-only" aria-label="Zatvori">
          <Icon name="close" />
        </Link>
        <h1>Nova glavobolja</h1>
        <div className="entry-head-actions d-only">
          <Link to="/" className="btn btn-outline">
            Odustani
          </Link>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Čuvam…" : "Sačuvaj unos"}
          </button>
        </div>
      </header>

      {submitError && (
        <p className="error" role="alert">
          {submitError}
        </p>
      )}

      <div className="entry-columns">
        <div className="entry-col">
          <IntensityPicker variant="hero" value={values.intensity} onChange={(v) => set("intensity", v)} error={errors.intensity} />

          <fieldset className="chip-group">
            <legend>Kada je počela?</legend>
            <div className="chips">
              {START_CHOICES.map((c) => (
                <button key={c.value} type="button" className="chip" aria-pressed={start === c.value} onClick={() => pickStart(c.value)}>
                  {c.label}
                </button>
              ))}
            </div>
            {start === "custom" && (
              <label className="field field-inline">
                <span className="visually-hidden">Početak</span>
                <input
                  type="datetime-local"
                  value={values.startedAt}
                  max={toDateTimeLocalValue(openedAt)}
                  onChange={(e) => set("startedAt", e.target.value)}
                />
              </label>
            )}
            {errors.startedAt && <p className="error">{errors.startedAt}</p>}
          </fieldset>

          <fieldset className="chip-group">
            <legend>Koliko traje?</legend>
            <div className="chips">
              {DURATION_CHOICES.map((c) => (
                <button key={c.value} type="button" className="chip" aria-pressed={duration === c.value} onClick={() => pickDuration(c.value)}>
                  {c.label}
                </button>
              ))}
            </div>
            {duration === "exact" && (
              <label className="field field-inline">
                <span className="visually-hidden">Trajanje u minutama</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  placeholder="Minuta"
                  value={values.duration}
                  onChange={(e) => set("duration", e.target.value)}
                />
              </label>
            )}
            {errors.durationMinutes && <p className="error">{errors.durationMinutes}</p>}
          </fieldset>
        </div>

        <div className="entry-col">
          <ChipGroup
            legend="Simptomi"
            options={SYMPTOMS}
            selected={values.symptoms}
            onChange={(next) => set("symptoms", next)}
            error={errors.symptoms}
          />
          <ChipGroup
            legend="Mogući okidači"
            hint="Vrijeme bilježimo sami, ne moraš ga birati."
            options={triggerOptions}
            selected={values.triggers}
            onChange={(next) => set("triggers", next)}
            error={errors.triggers}
          />
          <MedicationPicker initial={values.medication} onChange={(text) => set("medication", text)} />
          <label className="field field-big">
            Napomena
            <textarea
              rows={3}
              placeholder="Npr. počelo poslije predavanja"
              value={values.note}
              onChange={(e) => set("note", e.target.value)}
            />
          </label>
        </div>
      </div>

      <div className="save-bar m-only">
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={saving}>
          {saving ? "Čuvam…" : "Sačuvaj unos"}
        </button>
      </div>
    </form>
  );
}
