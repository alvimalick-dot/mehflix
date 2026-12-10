import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";

import { api } from "./api";

export type AuthUser = {
  id: string;
  email: string;
  phone: string | null;
  displayName: string | null;
  roles: string[];
};

type AuthResult = {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number | null;
  user: AuthUser;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { email: string; password: string; displayName: string; role: "customer" | "vendor"; phone?: string }) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function storeSession(result: AuthResult) {
  await SecureStore.setItemAsync("mehflix_access_token", result.accessToken);
  await SecureStore.setItemAsync("mehflix_user", JSON.stringify(result.user));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const raw = await SecureStore.getItemAsync("mehflix_user");
      if (raw) {
        try {
          setUser(JSON.parse(raw) as AuthUser);
        } catch {
          await SecureStore.deleteItemAsync("mehflix_user");
        }
      }
      setLoading(false);
    })();
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    login: async (email, password) => {
      const result = await api<AuthResult>("/api/auth/login", { method: "POST", body: { email, password } });
      await storeSession(result);
      setUser(result.user);
    },
    register: async (input) => {
      const result = await api<AuthResult>("/api/auth/register", { method: "POST", body: input });
      await storeSession(result);
      setUser(result.user);
    },
    logout: async () => {
      await SecureStore.deleteItemAsync("mehflix_access_token");
      await SecureStore.deleteItemAsync("mehflix_user");
      setUser(null);
    },
  }), [loading, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

