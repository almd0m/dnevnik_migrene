// Account deletion (Profil -> Opasna zona).

export const DELETE_CONFIRM_WORD = "OBRIŠI";

/** The delete button is enabled only when exactly OBRIŠI is typed (spaces around are ignored). */
export function isDeleteConfirmed(input: string): boolean {
  return input.trim() === DELETE_CONFIRM_WORD;
}

export type DeleteDeps = {
  /** Calls the delete-account Edge Function; returns an error message or null. */
  invoke: () => Promise<string | null>;
  signOut: () => Promise<void>;
  notify: (message: string) => void;
};

export const ACCOUNT_DELETED_MESSAGE = "Nalog je obrisan.";

/**
 * Deletes the account and, only on success, signs out and leaves a notice for /welcome.
 * Returns an error message for the dialog, or null on success.
 */
export async function runAccountDeletion(input: string, deps: DeleteDeps): Promise<string | null> {
  if (!isDeleteConfirmed(input)) return `Za potvrdu ukucaj ${DELETE_CONFIRM_WORD}.`;
  let error: string | null;
  try {
    error = await deps.invoke();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  if (error) return `Nalog nije obrisan: ${error}`;
  deps.notify(ACCOUNT_DELETED_MESSAGE);
  await deps.signOut();
  return null;
}
