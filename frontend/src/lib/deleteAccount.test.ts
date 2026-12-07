import { describe, expect, it, vi } from "vitest";
import { ACCOUNT_DELETED_MESSAGE, isDeleteConfirmed, runAccountDeletion } from "./deleteAccount";

describe("isDeleteConfirmed", () => {
  it("accepts exactly OBRIŠI (surrounding spaces ignored)", () => {
    expect(isDeleteConfirmed("OBRIŠI")).toBe(true);
    expect(isDeleteConfirmed("  OBRIŠI ")).toBe(true);
  });

  it("rejects anything else", () => {
    for (const s of ["", "obriši", "Obriši", "OBRISI", "OBRIŠ", "OBRIŠI!", "DA"]) {
      expect(isDeleteConfirmed(s)).toBe(false);
    }
  });
});

function deps(result: string | null | Error) {
  return {
    invoke: vi.fn(async () => {
      if (result instanceof Error) throw result;
      return result;
    }),
    signOut: vi.fn(async () => {}),
    notify: vi.fn(),
  };
}

describe("runAccountDeletion", () => {
  it("does not call the server without the confirmation word", async () => {
    const d = deps(null);
    expect(await runAccountDeletion("obriši", d)).toMatch(/OBRIŠI/);
    expect(d.invoke).not.toHaveBeenCalled();
    expect(d.signOut).not.toHaveBeenCalled();
  });

  it("on success leaves the notice and signs out", async () => {
    const d = deps(null);
    expect(await runAccountDeletion("OBRIŠI", d)).toBeNull();
    expect(d.invoke).toHaveBeenCalledOnce();
    expect(d.notify).toHaveBeenCalledWith(ACCOUNT_DELETED_MESSAGE);
    expect(d.signOut).toHaveBeenCalledOnce();
  });

  it("on a server error keeps the user signed in and returns the message", async () => {
    const d = deps("unauthorized");
    expect(await runAccountDeletion("OBRIŠI", d)).toBe("Nalog nije obrisan: unauthorized");
    expect(d.signOut).not.toHaveBeenCalled();
    expect(d.notify).not.toHaveBeenCalled();
  });

  it("treats a thrown network error the same way", async () => {
    const d = deps(new Error("Failed to fetch"));
    expect(await runAccountDeletion("OBRIŠI", d)).toBe("Nalog nije obrisan: Failed to fetch");
    expect(d.signOut).not.toHaveBeenCalled();
  });
});
