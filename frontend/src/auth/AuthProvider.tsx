import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";

export type Profile = {
  id: string;
  display_name: string | null;
  latitude: number;
  longitude: number;
  location_name: string | null;
};

type ProfileState = { forUser: string | null; profile: Profile | null; error: string | null };

type AuthContextValue = {
  session: Session | null;
  profile: Profile | null;
  profileError: string | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: (options?: { local?: boolean }) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [profileState, setProfileState] = useState<ProfileState>({
    forUser: null,
    profile: null,
    error: null,
  });

  useEffect(() => {
    // No awaited Supabase calls inside this callback (supabase-js deadlock caveat);
    // the profile is loaded by the effect below.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setSessionLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;

  const refreshProfile = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, latitude, longitude, location_name")
      .eq("id", userId)
      .maybeSingle();
    setProfileState({ forUser: userId, profile: data, error: error?.message ?? null });
  }, [userId]);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  // local: only forget the session in this browser (used after the account was deleted,
  // when the server no longer knows the user).
  const signOut = useCallback(async (options?: { local?: boolean }) => {
    await supabase.auth.signOut(options?.local ? { scope: "local" } : undefined);
  }, []);

  // Until the profile for the *current* user is loaded, report loading — otherwise
  // guards would briefly see "no profile" right after login and redirect to setup.
  const profileLoaded = userId === null || profileState.forUser === userId;
  const current = profileLoaded && userId ? profileState : null;

  return (
    <AuthContext.Provider
      value={{
        session,
        profile: current?.profile ?? null,
        profileError: current?.error ?? null,
        loading: sessionLoading || !profileLoaded,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
