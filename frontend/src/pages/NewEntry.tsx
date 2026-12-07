import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { EntryForm } from "../components/EntryForm";
import { emptyFormValues, type EntryPayload } from "../lib/entries";
import { supabase } from "../lib/supabase";

export function NewEntry() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [initial] = useState(() => emptyFormValues(new Date()));

  async function save(payload: EntryPayload): Promise<string | null> {
    // Only headache_entries is written; the DB trigger marks the day in daily_checkins.
    const { error } = await supabase
      .from("headache_entries")
      .insert({ ...payload, user_id: session!.user.id });
    if (error) return error.message;
    navigate("/");
    return null;
  }

  return (
    <>
      <h1>Nova glavobolja</h1>
      <EntryForm
        initial={initial}
        submitLabel="Sačuvaj unos"
        onSubmit={save}
        onCancel={() => navigate("/")}
      />
    </>
  );
}
