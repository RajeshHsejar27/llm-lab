import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { StarDustCursor } from "@/components/cursor/StarDust";
import { AuthProvider } from "@/lib/auth-context";
import { LayoutProvider } from "@/lib/layout-context";
import { AppearanceInit } from "@/components/AppearanceInit";
import { ToastProvider } from "@/components/ui/Toast";
import { CommandPaletteWrapper } from "@/components/ui/CommandPaletteWrapper";
import { ShortcutsModal } from "@/components/ui/ShortcutsModal";
import { OnboardingModal } from "@/components/ui/OnboardingModal";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "LLM Lab",
  description:
    "Unified platform for experimenting with cloud and local language models",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body className="bg-black text-white antialiased">
        <AuthProvider>
          <ToastProvider>
            <LayoutProvider>
              <AppearanceInit />
              <OnboardingModal />
              <CommandPaletteWrapper />
              <ShortcutsModal />
              <StarDustCursor />
              <div className="grid-bg fixed inset-0 pointer-events-none" />
              <Sidebar />
              <TopBar />
              <main className="ml-0 md:ml-60 mt-14 min-h-[calc(100vh-56px)] relative">
                {children}
              </main>
            </LayoutProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
