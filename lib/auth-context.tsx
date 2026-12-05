"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { hydrateSettings, getMe, clearToken, getToken, setToken, checkHealth, type UserResponse } from "./api-client";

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

  const [syncError,setSyncError] = useState(false);
  const refresh = useCallback(async () => {
    const token = getToken();
    setLoading(true);
    setUser(null);
    sessionStorage.removeItem("llmlab_inject_prompt");
    if (getToken() === "mock-token") {
      setUser(MOCK_USER);
      setLoading(false);
      return;
    }
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await getMe();
      if (getToken() !== token) return;
      await hydrateSettings(me.id).then(()=>setSyncError(false)).catch(()=>setSyncError(true));
      if (token !== getToken()) return;
      setUser(me);
      localStorage.setItem("llmlab_auth", JSON.stringify({ user: me, token: getToken() }));
    } catch {
      if (getToken() !== token) return;
      setUser(null);
      clearToken();
    } finally {
      if (getToken() === token) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    function changed(event: StorageEvent) {
      if (event.key === "llmlab_token" || event.key === null) void refresh();
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [refresh]);

  const logout = useCallback(() => {
    clearToken();
    sessionStorage.removeItem("llmlab_inject_prompt");
    if (typeof window !== "undefined") localStorage.removeItem("llmlab_auth");
    setUser(null);
  }, []);

  useEffect(() => {
    if (!user) return;
    const key = "llmlab:last-activity:"+user.id;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      clearTimeout(timer);
      const minutes = Number(localStorage.getItem("idle:"+user?.id) ?? "60");
      if (!minutes) return;
      const remaining = Number(localStorage.getItem(key) ?? Date.now()) + minutes*60000 - Date.now();
      if (remaining <= 0) { localStorage.removeItem(key); logout(); return; }
      timer = setTimeout(schedule,remaining);
    }
    function activity() { localStorage.setItem(key,String(Date.now())); schedule(); }
    if (!localStorage.getItem(key)) activity(); else schedule();
    window.addEventListener("pointerdown",activity);window.addEventListener("keydown",activity);
    window.addEventListener("llmlab:timeout",activity);window.addEventListener("storage",schedule);
    return () => { clearTimeout(timer); window.removeEventListener("pointerdown",activity);window.removeEventListener("keydown",activity);window.removeEventListener("llmlab:timeout",activity);window.removeEventListener("storage",schedule); };
  },[user,logout]);

  useEffect(()=>{
    if (!syncError || !user) return;
    const retry=()=>{hydrateSettings(user.id).then(()=>setSyncError(false)).catch(()=>{});};
    window.addEventListener("online",retry);
    return ()=>window.removeEventListener("online",retry);
  },[syncError,user]);
  const loginMock = useCallback(() => {
    setToken("mock-token");
    localStorage.setItem("llmlab_auth", JSON.stringify({ user: MOCK_USER, token: "mock-token" }));
    setUser(MOCK_USER);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, isAuthenticated: !!user, logout, refresh, loginMock }}>
      {syncError && user && <p role="alert">Account settings could not sync. <button onClick={()=>hydrateSettings(user.id).then(()=>setSyncError(false)).catch(()=>{})}>Retry</button></p>}
      {loading ? null : <React.Fragment key={user ? getToken() : "guest"}>{children}</React.Fragment>}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export { MOCK_USER };
