// "Mrak režim": one tap records a headache that is still going on.
//
//   start   -> insert entry (started_at = now, intensity 5, duration NULL = ongoing)
//   finish  -> write the measured duration, then the UI opens the entry for editing
//   cancel  -> delete the entry again
//
// The running attack is remembered in localStorage so leaving the page does not lose it.

export const DARK_INTENSITY = 5;
export const ATTACK_STORAGE_KEY = "dnevnik.darkAttack";

export type Attack = { id: string; startedAt: string };

export type AttackApi = {
  create: (row: { started_at: string; intensity: number; duration_minutes: null }) => Promise<{ id: string }>;
  setDuration: (id: string, minutes: number) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** Current duration of the entry, or undefined if it no longer exists. */
  durationOf: (id: string) => Promise<number | null | undefined>;
};

type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export async function startAttack(api: AttackApi, store: KeyValueStore, now: Date): Promise<Attack> {
  const startedAt = now.toISOString();
  const { id } = await api.create({ started_at: startedAt, intensity: DARK_INTENSITY, duration_minutes: null });
  const attack = { id, startedAt };
  store.setItem(ATTACK_STORAGE_KEY, JSON.stringify(attack));
  return attack;
}

/** Whole minutes since the start; at least 1 (the column requires > 0). */
export function elapsedMinutes(startedAt: string, now: Date): number {
  const ms = now.getTime() - new Date(startedAt).getTime();
  return Math.max(1, Math.round(ms / 60_000));
}

export async function finishAttack(
  api: AttackApi,
  store: KeyValueStore,
  attack: Attack,
  now: Date,
): Promise<number> {
  const minutes = elapsedMinutes(attack.startedAt, now);
  await api.setDuration(attack.id, minutes);
  store.removeItem(ATTACK_STORAGE_KEY);
  return minutes;
}

export async function cancelAttack(api: AttackApi, store: KeyValueStore, attack: Attack): Promise<void> {
  await api.remove(attack.id);
  store.removeItem(ATTACK_STORAGE_KEY);
}

/** The stored attack if its entry still exists and is still ongoing; otherwise forget it. */
export async function resumeAttack(api: AttackApi, store: KeyValueStore): Promise<Attack | null> {
  const raw = store.getItem(ATTACK_STORAGE_KEY);
  if (!raw) return null;
  let attack: Attack;
  try {
    attack = JSON.parse(raw) as Attack;
    if (typeof attack.id !== "string" || typeof attack.startedAt !== "string") throw new Error("shape");
  } catch {
    store.removeItem(ATTACK_STORAGE_KEY);
    return null;
  }
  const duration = await api.durationOf(attack.id);
  if (duration !== null) {
    // deleted (undefined) or already finished somewhere else
    store.removeItem(ATTACK_STORAGE_KEY);
    return null;
  }
  return attack;
}

/** 12 s -> "00:12", 75 min -> "1:15:00" */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}
