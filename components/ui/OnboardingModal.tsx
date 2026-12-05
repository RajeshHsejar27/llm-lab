"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function OnboardingModal() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(1);
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (localStorage.getItem("llmlab_onboarded") !== "true") {
        setVisible(true);
      }
    }
  }, []);

  const dismiss = () => {
    localStorage.setItem("llmlab_onboarded", "true");
    setVisible(false);
  };

  const navigateTo = (path: string) => {
    dismiss();
    router.push(path);
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[9998] flex items-center justify-center p-4">
      <div className="surface glass-heavy rounded-3xl border border-[rgba(255,255,255,0.12)] w-full max-w-lg p-8 animate-slide-up">
        {/* Step dots */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={cn(
                "w-2 h-2 rounded-full transition-all duration-300",
                n <= step ? "bg-white/80" : "bg-white/20"
              )}
            />
          ))}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="text-center space-y-5">
            <div className="w-16 h-16 glass rounded-2xl border border-[rgba(255,255,255,0.12)] flex items-center justify-center mx-auto">
              <FlaskConical size={32} className="text-white/70" />
            </div>
            <div>
              <h2 className="text-[22px] font-bold text-white mb-2">Welcome to LLM Lab</h2>
              <p className="text-[13px] text-white/50 leading-relaxed">
                Your unified workspace for experimenting with cloud and local language models.
                Compare models side-by-side, build RAG pipelines, and track costs — all in one place.
              </p>
            </div>
            <button
              onClick={() => setStep(2)}
              className="glass-md rounded-xl px-6 py-3 text-[13px] font-bold border border-[rgba(255,255,255,0.2)] text-white hover:bg-white/10 transition-all duration-200"
            >
              Get Started →
            </button>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="text-center">
              <h2 className="text-[20px] font-bold text-white mb-2">Connect your first provider</h2>
              <p className="text-[13px] text-white/50 leading-relaxed">
                Add an API key to start chatting with real models. You can use mock mode without any keys.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 py-2">
              {[
                { icon: "AN", label: "Anthropic" },
                { icon: "OA", label: "OpenAI" },
                { icon: "OL", label: "Ollama" },
              ].map((p) => (
                <div key={p.label} className="flex flex-col items-center gap-2">
                  <div className="glass rounded-xl px-3 py-2 border border-[rgba(255,255,255,0.1)] text-[11px] font-bold text-white/50 tracking-widest">
                    {p.icon}
                  </div>
                  <span className="text-[10px] text-white/35">{p.label}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => navigateTo("/providers")}
                className="glass-md rounded-xl px-6 py-3 text-[13px] font-bold border border-[rgba(255,255,255,0.2)] text-white hover:bg-white/10 transition-all duration-200"
              >
                Go to Providers →
              </button>
              <button
                onClick={dismiss}
                className="text-[12px] text-white/35 hover:text-white/60 transition-colors py-1"
              >
                Skip — use mock mode
              </button>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <div className="text-center space-y-5">
            <CheckCircle2 size={56} className="text-emerald-400 mx-auto" />
            <div>
              <h2 className="text-[20px] font-bold text-white mb-2">You're all set</h2>
              <p className="text-[13px] text-white/50 leading-relaxed">
                Explore the playground to compare models, browse the catalogue, or open the Prompt
                Library to get started fast.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              {[
                { label: "Playground", path: "/playground" },
                { label: "Catalogue", path: "/catalogue" },
                { label: "Prompt Library", path: "/prompts" },
              ].map((link) => (
                <button
                  key={link.label}
                  onClick={() => navigateTo(link.path)}
                  className="glass rounded-xl px-3 py-2 text-[11px] font-semibold text-white/60 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.25)] hover:text-white/90 transition-all duration-200"
                >
                  {link.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => navigateTo("/")}
              className="glass-md rounded-xl px-6 py-3 text-[13px] font-bold border border-[rgba(255,255,255,0.2)] text-white hover:bg-white/10 transition-all duration-200"
            >
              Open Dashboard
            </button>
          </div>
        )}

        {/* Bottom nav */}
        <div className="flex items-center justify-between mt-8">
          <button
            onClick={() => setStep((s) => s - 1)}
            className={cn(
              "text-[12px] text-white/35 hover:text-white/60 transition-colors",
              step === 1 && "invisible"
            )}
          >
            ← Back
          </button>
          <span className="text-[11px] text-white/30">Step {step} of 3</span>
          {step < 3 ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              className="text-[12px] text-white/35 hover:text-white/60 transition-colors"
            >
              Next →
            </button>
          ) : (
            <div className="w-12" />
          )}
        </div>

        {/* Skip link (always visible on steps 1-2) */}
        {step < 3 && (
          <div className="text-center mt-4">
            <button
              onClick={dismiss}
              className="text-[11px] text-white/20 hover:text-white/40 transition-colors"
            >
              Skip for now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
