"use client";
import { createContext, useContext, useState } from "react";

const LayoutContext = createContext<{
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
}>({ sidebarOpen: false, setSidebarOpen: () => {} });

export function LayoutProvider({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <LayoutContext.Provider value={{ sidebarOpen, setSidebarOpen }}>
      {children}
    </LayoutContext.Provider>
  );
}

export function useLayout() {
  return useContext(LayoutContext);
}
