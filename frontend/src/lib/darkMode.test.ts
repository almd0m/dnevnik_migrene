import { describe, expect, it } from "vitest";
import {
  ATTACK_STORAGE_KEY,
  cancelAttack,
  DARK_INTENSITY,
  elapsedMinutes,
  finishAttack,
  formatElapsed,
  resumeAttack,
  startAttack,
  type AttackApi,
} from "./darkMode";

type Row = { id: string; started_at: string; intensity: number; duration_minutes: number | null };

/** In-memory stand-in for headache_entries + localStorage. */
function setup() {
  const rows = new Map<string, Row>();
  let next = 1;
  const api: AttackApi = {
    create: async (row) => {
      const id = `e${next++}`;
      rows.set(id, { id, ...row });
      return { id };
    },
    setDuration: async (id, minutes) => {
      const r = rows.get(id);
      if (!r) throw new Error("not found");
      r.duration_minutes = minutes;
    },
    remove: async (id) => {
      rows.delete(id);
    },
    durationOf: async (id) => (rows.has(id) ? rows.get(id)!.duration_minutes : undefined),
  };
  const data = new Map<string, string>();
  const store = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
  return { rows, api, store, data };
}

const T0 = new Date("2026-12-07T18:24:00Z");
const later = (ms: number) => new Date(T0.getTime() + ms);

describe("Mrak režim flow", () => {
  it("'Boli me' creates an ongoing entry with intensity 5 starting now", async () => {
    const { rows, api, store, data } = setup();
    const attack = await startAttack(api, store, T0);
    expect(rows.get(attack.id)).toEqual({
      id: attack.id,
      started_at: T0.toISOString(),
      intensity: DARK_INTENSITY,
      duration_minutes: null,
    });
    expect(JSON.parse(data.get(ATTACK_STORAGE_KEY)!)).toEqual(attack);
  });

  it("'Prošlo je' writes the measured duration and forgets the attack", async () => {
    const { rows, api, store, data } = setup();
    const attack = await startAttack(api, store, T0);
    const minutes = await finishAttack(api, store, attack, later(47 * 60_000 + 20_000));
    expect(minutes).toBe(47);
    expect(rows.get(attack.id)?.duration_minutes).toBe(47);
    expect(data.has(ATTACK_STORAGE_KEY)).toBe(false);
  });

  it("a very short attack still gets 1 minute (the column requires > 0)", async () => {
    const { rows, api, store } = setup();
    const attack = await startAttack(api, store, T0);
    await finishAttack(api, store, attack, later(5_000));
    expect(rows.get(attack.id)?.duration_minutes).toBe(1);
  });

  it("'Poništi' deletes the entry", async () => {
    const { rows, api, store, data } = setup();
    const attack = await startAttack(api, store, T0);
    await cancelAttack(api, store, attack);
    expect(rows.size).toBe(0);
    expect(data.has(ATTACK_STORAGE_KEY)).toBe(false);
  });

  it("resumes a running attack after leaving the page", async () => {
    const { api, store } = setup();
    const attack = await startAttack(api, store, T0);
    expect(await resumeAttack(api, store)).toEqual(attack);
  });

  it("does not resume an attack that was finished or deleted elsewhere", async () => {
    const s1 = setup();
    const a1 = await startAttack(s1.api, s1.store, T0);
    await s1.api.setDuration(a1.id, 30); // edited in the history page
    expect(await resumeAttack(s1.api, s1.store)).toBeNull();
    expect(s1.data.has(ATTACK_STORAGE_KEY)).toBe(false);

    const s2 = setup();
    const a2 = await startAttack(s2.api, s2.store, T0);
    await s2.api.remove(a2.id);
    expect(await resumeAttack(s2.api, s2.store)).toBeNull();
  });

  it("ignores broken stored data", async () => {
    const { api, store, data } = setup();
    data.set(ATTACK_STORAGE_KEY, "{not json");
    expect(await resumeAttack(api, store)).toBeNull();
    expect(data.has(ATTACK_STORAGE_KEY)).toBe(false);
  });
});

describe("timer", () => {
  it("formats elapsed time", () => {
    expect(formatElapsed(12_000)).toBe("00:12");
    expect(formatElapsed(59 * 60_000 + 59_000)).toBe("59:59");
    expect(formatElapsed(75 * 60_000)).toBe("1:15:00");
    expect(formatElapsed(-5)).toBe("00:00");
  });

  it("rounds minutes", () => {
    expect(elapsedMinutes(T0.toISOString(), later(89_000))).toBe(1);
    expect(elapsedMinutes(T0.toISOString(), later(91_000))).toBe(2);
  });
});
