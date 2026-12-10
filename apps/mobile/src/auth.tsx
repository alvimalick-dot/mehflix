import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";

import { api, clearStoredSession, MobileApiError, onAuthExpired, refreshAuthSessionIfNeeded } from "./api";
import { unregisterPushDevice } from "./push";

export type AuthUser = {
  id: string;
  email: string;
  phone: string | null;
  displayName: string | null;
  roles: string[];
};

type AuthResult = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number | null;
  user: AuthUser;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  authError: string;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (input: { email: string; password: string; displayName: string; role: "customer" | "vendor"; phone?: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function storeSession(result: AuthResult) {
  await SecureStore.setItemAsync("mehflix_access_token", result.accessToken);
  await SecureStore.setItemAsync("mehflix_refresh_token", result.refreshToken);
  if (result.expiresAt !== null) {
    await SecureStore.setItemAsync("mehflix_expires_at", String(result.expiresAt));
  } else {
    await SecureStore.deleteItemAsync("mehflix_expires_at");
  }
  await SecureStore.setItemAsync("mehflix_user", JSON.stringify(result.user));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthExpired(() => {
      setUser(null);
      setAuthError("Your session has ended. Sign in again to continue.");
    });
    void (async () => {
      try {
        const token = await SecureStore.getItemAsync("mehflix_access_token");
        const refreshToken = await SecureStore.getItemAsync("mehflix_refresh_token");
        if (token || refreshToken) {
          const currentUser = await api<AuthUser>("/api/auth/me", { auth: true });
          setUser(currentUser);
          await SecureStore.setItemAsync("mehflix_user", JSON.stringify(currentUser));
        }
      } catch (error) {
        if (error instanceof MobileApiError && error.status === 401) {
          await clearStoredSession(false);
        } else {
          setAuthError("We couldn't verify your session. Check your connection and sign in again.");
        }
      } finally {
        setLoading(false);
      }
    })();
    const refreshTimer = setInterval(() => {
      void refreshAuthSessionIfNeeded().then((refreshed) => {
        if (!refreshed) setUser(null);
      });
    }, 30_000);
    return () => {
      unsubscribe();
      clearInterval(refreshTimer);
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    authError,
    login: async (email, password) => {
      setAuthError("");
      const result = await api<AuthResult>("/api/auth/login", { method: "POST", body: { email, password } });
      await storeSession(result);
      setUser(result.user);
      return result.user;
    },
    register: async (input) => {
      setAuthError("");
      const result = await api<AuthResult>("/api/auth/register", { method: "POST", body: input });
      await storeSession(result);
      setUser(result.user);
      return result.user;
    },
    logout: async () => {
      try {
        await unregisterPushDevice();
      } finally {
        await clearStoredSession(false);
        setUser(null);
      }
    },
  }), [authError, loading, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

