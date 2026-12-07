import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    "Nedostaju VITE_SUPABASE_URL i VITE_SUPABASE_ANON_KEY. Kopiraj frontend/.env.example u frontend/.env i upiši vrijednosti.",
  );
}

export const supabase = createClient(url, anonKey);
