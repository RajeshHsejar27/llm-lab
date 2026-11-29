"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { getMe, clearToken, getToken, setToken, checkHealth, type UserResponse } from "./api-client";

const MOCK_USER: UserResponse = {
  id: 1,
  email: "rajesh.n2@cognizant.com",
  display_name: "Rajesh N",
  organization: "Cognizant",
  is_active: true,
};

interface AuthState {
  user: UserResponse | null;
  loading: boolean;
  isAuthenticated: boolean;
  logout: () => void;
  refresh: () => Promise<void>;
  loginMock: () => void;
}

const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  isAuthenticated: false,
  logout: () => {},
  refresh: async () => {},
  loginMock: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const stored = typeof window !== "undefined" ? localStorage.getItem("llmlab_auth") : null;
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed.token) setToken(parsed.token);
        if (parsed.user) {
          setUser(parsed.user);
          setLoading(false);
          if (parsed.token !== "mock-token") {
            try {
              const me = await getMe();
              setUser(me);
              localStorage.setItem("llmlab_auth", JSON.stringify({ user: me, token: parsed.token }));
            } catch {
              // keep stored user
            }
          }
          return;
        }
      } catch {
        localStorage.removeItem("llmlab_auth");
      }
    }
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await getMe();
      setUser(me);
      localStorage.setItem("llmlab_auth", JSON.stringify({ user: me, token: getToken() }));
    } catch {
      setUser(null);
      clearToken();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(() => {
    clearToken();
    if (typeof window !== "undefined") localStorage.removeItem("llmlab_auth");
    setUser(null);
  }, []);

  const loginMock = useCallback(() => {
    setToken("mock-token");
    localStorage.setItem("llmlab_auth", JSON.stringify({ user: MOCK_USER, token: "mock-token" }));
    setUser(MOCK_USER);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, isAuthenticated: !!user, logout, refresh, loginMock }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export { MOCK_USER };
