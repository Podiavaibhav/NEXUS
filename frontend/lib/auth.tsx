"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, refreshSession, setAccessToken, type AuthResponse } from "@/lib/api";
import type { Me } from "@/lib/types";

interface AuthContextValue {
  user: Me | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<Me>;
  register: (displayName: string, email: string, password: string) => Promise<Me>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<Me | null>;
  setUser: (user: Me | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toMe(data: AuthResponse): Me {
  return {
    id: data.user.id,
    email: data.user.email,
    display_name: data.user.display_name,
    date_joined: data.user.date_joined,
    organizations: data.user.organizations,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const session = await refreshSession();
      if (!active) return;
      if (session) setUser(toMe(session));
      setLoading(false);
    })();
    const onUnauthorized = () => {
      setAccessToken(null);
      setUser(null);
    };
    window.addEventListener("nexus:unauthorized", onUnauthorized);
    return () => {
      active = false;
      window.removeEventListener("nexus:unauthorized", onUnauthorized);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.post<AuthResponse>(
      "/api/v1/auth/token/",
      { email, password },
      undefined,
      undefined,
    );
    setAccessToken(data.access);
    const me = toMe(data);
    setUser(me);
    return me;
  }, []);

  const register = useCallback(async (displayName: string, email: string, password: string) => {
    const data = await api.post<AuthResponse>(
      "/api/v1/auth/register/",
      { display_name: displayName, email, password },
    );
    setAccessToken(data.access);
    const me = toMe(data);
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/api/v1/auth/logout/", {});
    } catch {
      // The session is cleared locally even if the server call fails.
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const me = await api.get<Me>("/api/v1/auth/me/");
      setUser(me);
      return me;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshMe, setUser }),
    [user, loading, login, register, logout, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
