"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useStore } from "./StoreProvider";

export interface AuthUserSummary {
  id: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
  phone: string | null;
  phoneVerified: boolean;
  createdAt?: string;
}

export interface AuthSessionState {
  loading: boolean;
  configured: boolean;
  authenticated: boolean;
  user: AuthUserSummary | null;
  role: "guest" | "customer" | "admin";
  isAdmin: boolean;
  aal: string | null;
  nextAal: string | null;
  providers: string[];
  refreshSession: () => Promise<AuthUserSummary | null>;
  signOut: () => Promise<void>;
  mergeGuestForCurrentUser: (userId?: string) => Promise<void>;
}

const DEFAULT_AUTH: AuthSessionState = {
  loading: true,
  configured: false,
  authenticated: false,
  user: null,
  role: "guest",
  isAdmin: false,
  aal: null,
  nextAal: null,
  providers: [],
  refreshSession: async () => null,
  signOut: async () => {},
  mergeGuestForCurrentUser: async () => {},
};

const AuthContext = createContext<AuthSessionState>(DEFAULT_AUTH);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { state, clearAcknowledgedGuestData, showToast } = useStore();
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [role, setRole] = useState<"guest" | "customer" | "admin">("guest");
  const [isAdmin, setIsAdmin] = useState(false);
  const [aal, setAal] = useState<string | null>(null);
  const [nextAal, setNextAal] = useState<string | null>(null);
  const [providers, setProviders] = useState<string[]>([]);
  const mergingRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const mergeGuestForCurrentUser = useCallback(
    async (overrideUserId?: string) => {
      const uid = overrideUserId ?? user?.id;
      if (!uid || mergingRef.current) return;
      const snapshot = stateRef.current;
      if (snapshot.cart.length === 0 && snapshot.saved.length === 0) return;

      const sessionFlag = `dalton.merged.${uid}`;
      const fingerprint = JSON.stringify({
        cart: snapshot.cart.map((c) => [c.sku, c.quantity]).sort(),
        saved: [...snapshot.saved].sort(),
      });
      if (typeof window !== "undefined") {
        const last = sessionStorage.getItem(sessionFlag);
        if (last === fingerprint) return;
      }

      mergingRef.current = true;
      try {
        const res = await fetch("/api/account/merge-guest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mergeKey: `${uid}:${fingerprint.length}:${snapshot.cart.length}:${snapshot.saved.length}`,
            cart: snapshot.cart.map((l) => ({ sku: l.sku, quantity: l.quantity })),
            saved: snapshot.saved,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          mergedCartLines?: number;
          mergedSaved?: number;
          acknowledgedSkus?: string[];
          acknowledgedSavedIds?: string[];
        };
        if (data.ok) {
          if (typeof window !== "undefined") {
            sessionStorage.setItem(sessionFlag, fingerprint);
          }
          clearAcknowledgedGuestData(
            data.acknowledgedSkus ?? [],
            data.acknowledgedSavedIds ?? []
          );
          if ((data.mergedCartLines ?? 0) > 0 || (data.mergedSaved ?? 0) > 0) {
            showToast(
              `Synced ${data.mergedCartLines ?? 0} bag item(s) and ${data.mergedSaved ?? 0} saved item(s) to your account.`
            );
          }
        }
      } catch {
        // Keep local guest data intact if network merge fails
      } finally {
        mergingRef.current = false;
      }
    },
    [clearAcknowledgedGuestData, showToast, user?.id]
  );

  const refreshSession = useCallback(async (): Promise<AuthUserSummary | null> => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) throw new Error("session_check_failed");
      const data = (await res.json()) as {
        configured: boolean;
        authenticated: boolean;
        user: AuthUserSummary | null;
        role: "guest" | "customer" | "admin";
        isAdmin: boolean;
        aal: string | null;
        nextAal?: string | null;
        providers: string[];
      };
      setConfigured(Boolean(data.configured));
      setAuthenticated(Boolean(data.authenticated && data.user));
      setUser(data.user ?? null);
      setRole(data.role ?? "guest");
      setIsAdmin(Boolean(data.isAdmin));
      setAal(data.aal ?? null);
      setNextAal(data.nextAal ?? null);
      setProviders(data.providers ?? []);
      setLoading(false);
      return data.user ?? null;
    } catch {
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    let unsub: (() => void) | null = null;
    void refreshSession().then(async (authedUser) => {
      if (authedUser && typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        if (params.get("merge") === "pending") {
          void mergeGuestForCurrentUser(authedUser.id);
          params.delete("merge");
          const clean = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
          window.history.replaceState({}, "", clean);
        }
      }
      // Only load @supabase/ssr browser bundle dynamically when Supabase cookies exist
      // so cold anonymous demo loads avoid pulling the entire auth SDK upfront.
      const hasCookie =
        typeof document !== "undefined" &&
        /(?:^|;\s*)(?:sb-|.*auth-token)/.test(document.cookie);
      if (authedUser || hasCookie) {
        const { createSupabaseBrowserClient } = await import("@/lib/supabase/client");
        const client = createSupabaseBrowserClient();
        if (client) {
          const { data } = client.auth.onAuthStateChange((event) => {
            if (
              event === "SIGNED_IN" ||
              event === "SIGNED_OUT" ||
              event === "USER_UPDATED" ||
              event === "TOKEN_REFRESHED"
            ) {
              void refreshSession().then((u) => {
                if (event === "SIGNED_IN" && u) {
                  void mergeGuestForCurrentUser(u.id);
                }
              });
            }
          });
          unsub = () => data.subscription.unsubscribe();
        }
      }
    });
    return () => {
      unsub?.();
    };
  }, [refreshSession, mergeGuestForCurrentUser]);

  const signOut = useCallback(async () => {
    const prevUid = user?.id;
    try {
      await fetch("/auth/logout", { method: "POST" });
    } catch {
      // continue client cleanup
    }
    const { createSupabaseBrowserClient } = await import("@/lib/supabase/client");
    const client = createSupabaseBrowserClient();
    if (client) {
      await client.auth.signOut().catch(() => undefined);
    }
    if (typeof window !== "undefined" && prevUid) {
      sessionStorage.removeItem(`dalton.merged.${prevUid}`);
    }
    setAuthenticated(false);
    setUser(null);
    setRole("guest");
    setIsAdmin(false);
    setAal(null);
    setNextAal(null);
    setProviders([]);
    showToast("Signed out cleanly.");
  }, [showToast, user?.id]);

  return (
    <AuthContext.Provider
      value={{
        loading,
        configured,
        authenticated,
        user,
        role,
        isAdmin,
        aal,
        nextAal,
        providers,
        refreshSession,
        signOut,
        mergeGuestForCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthSessionState {
  return useContext(AuthContext);
}
