"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MascotStage, type KnightState } from "@/components/mascot/MascotStage";
import { Nav } from "@/components/layout/Nav";
import { Scene } from "@/components/mascot/Scene";
import type { ChallengeMood, DayState } from "@/lib/challenge-rules";
import type { CurrentChallenge } from "@/lib/challenges";
import { ensureSession, fetchSummary, type SessionSummary } from "@/lib/session";
import { ChallengeForm } from "./ChallengeForm";

const MOODS: Record<ChallengeMood, { knight: KnightState; text: (c: CurrentChallenge) => string }> = {
  normal: { knight: "idle", text: () => "Bugünün görevleri seni bekliyor. Küçük başla, yeter ki başla." },
  tamam: { knight: "happy", text: (c) => `Bugün tamam. ${c.completed} gün cebinde kral!` },
  kritik: { knight: "talk", text: () => "Dün kaçtı, olur. Bugün asgarisini yapsan bile yeter, üst üste iki gün yok." },
  dönüş: { knight: "sad", text: (c) => `Birkaç gün kaçtı ama sayaç sıfırlanmadı, ${c.completed} günün duruyor. Bugün geri dön.` },
  başardı: { knight: "happy", text: (c) => `Başardın! ${c.days} günün ${c.completed} tanesini tamamladın.` },
  bitti: { knight: "idle", text: (c) => `Bitti: ${c.days} günde ${c.completed}, hedef ${c.target} idi. Daha kısa ya da daha kolay bir turla tekrar dene.` },
};

const DAY_STYLE: Record<DayState, { style: React.CSSProperties; mark: string; label: string }> = {
  tamam: { style: { background: "var(--accent-gold)", color: "var(--text-on-gold)", borderColor: "var(--accent-gold)" }, mark: "✓", label: "tamamlandı" },
  kaçtı: { style: { background: "var(--wood-950)", color: "var(--tan-400)", borderColor: "var(--border-strong)" }, mark: "·", label: "kaçtı" },
  bugün: { style: { background: "var(--surface-glass-strong)", color: "var(--gold-400)", borderColor: "var(--gold-400)", borderWidth: 2 }, mark: "", label: "bugün" },
  gelecek: { style: { background: "transparent", color: "var(--parchment-100)", borderColor: "var(--border-strong)" }, mark: "", label: "gelecek" },
};

function Calendar({ challenge }: { challenge: CurrentChallenge }) {
  return (
    <ol style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, margin: 0, padding: 0, listStyle: "none" }}>
      {challenge.calendar.map((day, i) => {
        const { style, mark, label } = DAY_STYLE[day.state];
        const partial = day.state !== "tamam" && day.done > 0 ? `${day.done}/${challenge.tasks.length}` : null;
        return (
          <li
            key={day.date}
            aria-label={`${i + 1}. gün, ${label}${partial ? `, ${partial} görev` : ""}`}
            title={day.date}
            style={{
              aspectRatio: "1",
              borderStyle: "solid",
              borderWidth: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              ...style,
            }}
          >
            <span style={{ fontSize: 11 }}>{i + 1}</span>
            <span style={{ fontSize: 12, lineHeight: 1.1, minHeight: 13 }}>{partial ?? mark}</span>
          </li>
        );
      })}
    </ol>
  );
}

function TaskRow({
  task,
  disabled,
  onToggle,
}: {
  task: CurrentChallenge["tasks"][number];
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <Card variant="glass" style={{ background: "var(--surface-glass-strong)", display: "flex", gap: 14, alignItems: "center" }}>
      <button
        onClick={onToggle}
        disabled={disabled}
        aria-label={task.title}
        aria-pressed={task.doneToday}
        style={{
          width: 44,
          height: 44,
          flexShrink: 0,
          border: "2px solid var(--tan-400)",
          borderRadius: "var(--radius-sm)",
          background: task.doneToday ? "var(--accent-gold)" : "transparent",
          color: "var(--text-on-gold)",
          cursor: disabled ? "default" : "pointer",
          opacity: disabled ? 0.4 : 1,
          fontSize: 18,
        }}
      >
        {task.doneToday ? "✓" : ""}
      </button>
      <div style={{ minWidth: 0 }}>
        {task.cue && <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gold-400)" }}>{task.cue}</div>}
        <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)" }}>{task.title}</div>
        {task.minimum && (
          <div style={{ fontSize: 13, color: "var(--parchment-100)", marginTop: 2 }}>Kötü günde: {task.minimum}</div>
        )}
      </div>
    </Card>
  );
}

function headline(c: CurrentChallenge) {
  if (c.phase === "başlamadı") return c.startsIn === 1 ? "Yarın başlıyor" : `${c.startsIn} gün sonra başlıyor`;
  if (c.phase === "bitti") return "Challenge bitti";
  return `${c.dayNumber}. gün / ${c.days}`;
}

export function Challenge() {
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [challenge, setChallenge] = useState<CurrentChallenge | null | undefined>(undefined); // undefined: yükleniyor
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/challenges/current", { credentials: "include" });
    if (!res.ok) throw new Error("load failed");
    setChallenge((await res.json()).challenge);
    setFailed(false);
  }, []);

  useEffect(() => {
    ensureSession()
      .then(setSession)
      .then(load)
      .catch(() => setFailed(true));
  }, [load]);

  // Sunucuya bir istek atar, sonra ekranı tazeler. busy, çift tıklamanın iki kez saymasını önler.
  async function act(url: string, method: "POST" | "DELETE") {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, { method, credentials: "include" });
      if (!res.ok) throw new Error("request failed");
      await load();
      fetchSummary().then((s) => s && setSession(s));
    } catch {
      setError("Bir şeyler ters gitti kral, tekrar dener misin?");
    } finally {
      setBusy(false);
    }
  }

  async function finish(id: string) {
    await act(`/api/v1/challenges/${id}/finish`, "POST");
    setConfirming(false);
  }

  const mood = challenge && MOODS[challenge.mood];

  return (
    <Scene>
      <Nav
        user={session?.user ?? null}
        level={session?.level}
        xpIntoLevel={session?.xpIntoLevel}
        xpForNextLevel={session?.xpForNextLevel}
      />
      <main
        style={{
          flex: 1,
          maxWidth: 560,
          width: "100%",
          margin: "0 auto",
          padding: "32px 20px 96px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <h1 style={{ fontFamily: "var(--font-display)", color: "var(--gold-400)", fontSize: 22, margin: 0, textShadow: "0 2px 6px rgba(0,0,0,0.8)" }}>
          {challenge ? challenge.title : "Yeni challenge"}
        </h1>

        {failed && (
          <Card variant="glass">
            <p style={{ margin: "0 0 12px", fontSize: 14 }}>Challenge yüklenemedi kral.</p>
            <Button size="sm" onClick={() => load().catch(() => setFailed(true))}>
              Tekrar dene
            </Button>
          </Card>
        )}
        {!failed && challenge === undefined && <p style={{ color: "var(--tan-400)", fontSize: 14 }}>Yükleniyor...</p>}
        {!failed && challenge === null && <ChallengeForm onCreated={load} />}

        {challenge && mood && (
          <>
            <Card variant="glass" style={{ background: "var(--surface-glass-strong)", display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                <span style={{ fontSize: 24, fontWeight: 800, color: "var(--gold-400)" }}>{headline(challenge)}</span>
                <span style={{ fontSize: 13, color: "var(--parchment-100)" }}>
                  {challenge.completed} gün tamam · hedef {challenge.target}
                </span>
              </div>
              <Calendar challenge={challenge} />
              {challenge.phase !== "başlamadı" && (
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <MascotStage state={mood.knight} frame={false} size={64} />
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{mood.text(challenge)}</p>
                </div>
              )}
            </Card>

            {error && (
              <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--gold-400)" }}>
                {error}
              </p>
            )}

            {challenge.phase !== "bitti" &&
              challenge.tasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  disabled={busy || challenge.phase === "başlamadı"}
                  onToggle={() => act(`/api/v1/goals/${t.id}/checkin`, t.doneToday ? "DELETE" : "POST")}
                />
              ))}

            {challenge.phase === "bitti" ? (
              <Button size="lg" disabled={busy} onClick={() => finish(challenge.id)}>
                Kapat ve yenisini kur
              </Button>
            ) : confirming ? (
              <Card variant="glass" style={{ background: "var(--surface-glass-strong)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 13, flex: "1 1 200px" }}>
                  Challenge kapanır, görevleri listenden kalkar. Emin misin?
                </span>
                <Button variant="danger" size="sm" disabled={busy} onClick={() => finish(challenge.id)}>
                  Bitir
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                  Vazgeç
                </Button>
              </Card>
            ) : (
              <button
                onClick={() => setConfirming(true)}
                style={{ alignSelf: "center", background: "none", border: "none", color: "var(--parchment-100)", cursor: "pointer", fontSize: 13, minHeight: 44, textDecoration: "underline" }}
              >
                Challenge&apos;ı erken bitir
              </button>
            )}
          </>
        )}
      </main>
    </Scene>
  );
}
