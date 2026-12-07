// One-time notice shown on the next page (e.g. "Nalog je obrisan." on /welcome).
// sessionStorage survives the redirect chain after sign-out.
const KEY = "dnevnik.flash";

export function setFlash(message: string): void {
  sessionStorage.setItem(KEY, message);
}

export function peekFlash(): string | null {
  return sessionStorage.getItem(KEY);
}

export function clearFlash(): void {
  sessionStorage.removeItem(KEY);
}
