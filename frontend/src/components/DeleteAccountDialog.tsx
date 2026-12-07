import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthProvider";
import { DELETE_CONFIRM_WORD, isDeleteConfirmed, runAccountDeletion } from "../lib/deleteAccount";
import { setFlash } from "../lib/flash";
import { supabase } from "../lib/supabase";
import { Icon } from "./Icon";

/** Calls the delete-account Edge Function with the user's JWT (added by supabase-js). */
async function invokeDelete(): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke<{ deleted?: boolean; error?: string }>("delete-account", {
    body: {},
  });
  if (error) {
    // FunctionsHttpError: the function's own message is in the response body
    const context = (error as { context?: Response }).context;
    const body = context ? await context.json().catch(() => null) : null;
    return body?.error ?? error.message;
  }
  return data?.deleted ? null : "neočekivan odgovor servera";
}

export function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { signOut } = useAuth();
  const ref = useRef<HTMLDialogElement>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setInput("");
      setError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const message = await runAccountDeletion(input, {
      invoke: invokeDelete,
      notify: setFlash,
      // the user no longer exists on the server: only clear the local session;
      // the route guard then sends the browser to /welcome, which shows the notice
      signOut: () => signOut({ local: true }),
    });
    if (message) {
      setError(message);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="delete-title"
      onClose={onClose}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
    >
      <form className="modal-body" onSubmit={handleSubmit}>
        <div className="modal-icon">
          <Icon name="warning" size={24} strokeWidth={1.8} />
        </div>
        <h2 id="delete-title">Obrisati nalog?</h2>
        <p>
          Trajno se brišu tvoj nalog, profil, <strong>svi unosi glavobolje</strong> i svi check-in-ovi. Ovo se ne
          može poništiti.
        </p>
        <label className="field">
          Za potvrdu ukucaj {DELETE_CONFIRM_WORD}
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={busy}
            aria-describedby={error ? "delete-error" : undefined}
          />
        </label>
        {error && (
          <p id="delete-error" className="error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>
            Odustani
          </button>
          <button type="submit" className="btn btn-danger" disabled={!isDeleteConfirmed(input) || busy}>
            {busy ? "Brišem…" : "Obriši nalog"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
