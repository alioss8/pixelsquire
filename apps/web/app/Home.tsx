"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/Input";
import { MascotStage } from "@/components/mascot/MascotStage";
import { Scene } from "@/components/mascot/Scene";
import { Nav } from "@/components/layout/Nav";
import { IntentTile, mascotStateFor } from "@/components/intent/IntentTile";
import type { CreateGoalData, IntentResult } from "@/components/intent/types";
import { Welcome } from "@/components/layout/Welcome";
import { homeView, SUGGESTIONS, type Suggestion } from "@/lib/home-rules";
import { ensureSession, type SessionSummary } from "@/lib/session";

function TypingIndicator() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--tan-400)", fontSize: 13, padding: "4px 2px" }}>
      <span>Şövalye düşünüyor</span>
      <span style={{ display: "flex", gap: 3 }}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: 5,
              height: 5,
              borderRadius: "50%",
              background: "var(--tan-400)",
              animation: `ps-blink 1s ${i * 0.15}s infinite`,
            }}
          />
        ))}
      </span>
      <style>{`@keyframes ps-blink{0%,80%,100%{opacity:.2}40%{opacity:1}}`}</style>
    </div>
  );
}

export function Home() {
  const router = useRouter();
  const inputRef = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [sessionFailed, setSessionFailed] = useState(false);
  const [text, setText] = useState("");
  const [result, setResult] = useState<IntentResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ensureSession()
      .then(setSession)
      .catch(() => setSessionFailed(true));
  }, []);

  const view = homeView(session, sessionFailed);

  function pick(s: Suggestion) {
    if (s.kind === "link") return router.push(s.href);
    setText(s.text);
    if (s.kind === "run") runCommand(s.text);
    else inputRef.current?.querySelector("input")?.focus();
  }

  async function runCommand(query: string) {
    if (!query.trim()) return;
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ text: query }),
      });
      if (!res.ok) throw new Error("intent failed");
      const data: IntentResult = await res.json();
      setResult(data);
    } catch {
      setError("Şövalye şu an cevap veremiyor kral, bir daha dener misin?");
    } finally {
      setLoading(false);
      setText("");
    }
  }

  async function deleteGoal(id: string) {
    try {
      const res = await fetch(`/api/v1/goals/${id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("delete failed");
      setResult((prev) => {
        if (!prev || prev.intent !== "CREATE_GOAL") return prev;
        const data = prev.data as CreateGoalData | undefined;
        return {
          ...prev,
          data: { ...data, goals: data?.goals?.filter((g) => g.id !== id) },
        };
      });
    } catch {
      setError("Silinemedi kral, Questler sayfasından tekrar dener misin?");
    }
  }

  return (
    <Scene>
      <Nav
        user={session?.user ?? null}
        level={session?.level}
        xpIntoLevel={session?.xpIntoLevel}
        xpForNextLevel={session?.xpForNextLevel}
      />
      <div
        style={{
          flex: 1,
          maxWidth: 640,
          width: "100%",
          margin: "0 auto",
          padding: "48px 20px 96px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, textAlign: "center" }}>
          <div
            style={{
              fontFamily: "var(--font-display)",
              color: "var(--gold-500)",
              fontSize: 34,
              fontWeight: 700,
              textShadow: "0 2px 8px rgba(0,0,0,0.65)",
            }}
          >
            PixelSquire
          </div>
          <div
            style={{
              color: "var(--parchment-100)",
              fontSize: 20,
              fontWeight: 700,
              maxWidth: 440,
              textWrap: "balance",
              lineHeight: 1.4,
              textShadow: "0 1px 3px rgba(0,0,0,0.9), 0 2px 12px rgba(0,0,0,0.7)",
            }}
          >
            Hedeflerini yaz, her gün işaretle. Şövalyen takip etsin.
          </div>
        </div>

        {view === "welcome" && <Welcome />}

        {view === "chat" && (
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              ref={inputRef}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                background: "var(--surface-glass)",
                backdropFilter: "blur(var(--blur-glass))",
                border: "1px solid var(--surface-glass-border)",
                borderRadius: "var(--radius-lg)",
                padding: "8px 12px 8px 8px",
              }}
            >
              <MascotStage state={mascotStateFor(loading, result)} frame={false} size={84} />
              <Input
                placeholder="Şövalyeye bir şey söyle..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                style={{ background: "transparent", border: "none", borderRadius: "var(--radius-lg)", fontSize: 15, padding: "12px 4px" }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") runCommand(text);
                }}
              />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", maxWidth: 560 }}>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.label}
                  onClick={() => pick(s)}
                  style={{
                    fontFamily: "var(--font-body)",
                    fontWeight: 700,
                    fontSize: 12,
                    whiteSpace: "nowrap",
                    padding: "8px 14px",
                    backdropFilter: "blur(var(--blur-glass))",
                    borderRadius: "var(--radius-lg)",
                    cursor: "pointer",
                    ...(s.kind === "prefill"
                      ? {
                          background: "var(--accent-gold)",
                          color: "var(--text-on-gold)",
                          border: "1px solid var(--accent-gold)",
                        }
                      : {
                          background: "var(--surface-glass)",
                          color: "var(--text-secondary)",
                          border: "1px solid var(--surface-glass-border)",
                        }),
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && !loading && (
          <div
            style={{
              width: "100%",
              maxWidth: 560,
              background: "var(--surface-glass)",
              border: "1px solid var(--state-danger)",
              borderRadius: "var(--radius-lg)",
              padding: "12px 16px",
              boxSizing: "border-box",
            }}
          >
            <p style={{ margin: 0, fontSize: 13, color: "var(--parchment-100)" }}>{error}</p>
          </div>
        )}

        {loading && <TypingIndicator />}
        {result && !loading && (
          <div style={{ width: "100%" }}>
            <IntentTile result={result} onDeleteGoal={deleteGoal} />
          </div>
        )}
      </div>
    </Scene>
  );
}
