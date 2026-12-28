"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EMPTY_GOAL, GoalForm, type GoalDraft } from "@/components/layout/GoalForm";
import { GoalRow } from "@/components/layout/GoalRow";
import { Nav } from "@/components/layout/Nav";
import { ReminderHint } from "@/components/layout/ReminderHint";
import { MascotStage } from "@/components/mascot/MascotStage";
import { Scene } from "@/components/mascot/Scene";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { isSettled, splitGoals, type GoalView } from "@/lib/goal-list-rules";
import { ensureSession, fetchSummary, type SessionSummary } from "@/lib/session";

const panel: React.CSSProperties = { background: "var(--surface-glass-strong)" };
const overScene: React.CSSProperties = { color: "var(--parchment-100)", textShadow: "0 1px 4px rgba(0,0,0,0.9)" };

function request(path: string, method: string, body?: unknown) {
  return fetch(`/api/v1/goals${path}`, {
    method,
    credentials: "include",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
}

export function Quests() {
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [goals, setGoals] = useState<GoalView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<{ id: string; xp: number } | null>(null);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadGoals() {
    const res = await request("", "GET");
    if (!res.ok) throw new Error("load failed");
    setGoals(await res.json());
    setFailed(false);
  }

  function start() {
    ensureSession()
      .then(setSession)
      .then(loadGoals)
      .catch(() => setFailed(true));
  }

  useEffect(start, []);

  // Sunucuya yazar, sonra listeyi tazeler. Hata olursa mesaj gösterir ve null döner.
  async function save(path: string, method: string, body: unknown, failMessage: string) {
    setError(null);
    try {
      const res = await request(path, method, body);
      if (!res.ok) throw new Error("request failed");
      const data = await res.json();
      await loadGoals();
      return data;
    } catch {
      setError(failMessage);
      return null;
    }
  }

  async function mark(id: string, method: "POST" | "DELETE") {
    setBusyId(id);
    const data = await save(`/${id}/checkin`, method, undefined, "İşaretlenemedi, tekrar dener misin?");
    setBusyId(null);
    if (!data) return;

    if (method === "POST") {
      setCelebrate({ id, xp: data.xpGained });
      setTimeout(() => setCelebrate((c) => (c?.id === id ? null : c)), 1500);
      if (session && data.level > session.level) {
        setLevelUp(data.level);
        setTimeout(() => setLevelUp(null), 2600);
      }
    }
    fetchSummary().then((s) => s && setSession(s));
  }

  async function add({ reminderTime, ...draft }: GoalDraft) {
    const body = reminderTime ? { ...draft, reminderTime } : draft;
    const ok = Boolean(await save("", "POST", body, "Hedef eklenemedi, tekrar dener misin?"));
    if (ok) setAdding(false);
    return ok;
  }

  const { open, settled, challenge } = splitGoals(goals ?? []);
  const challengeDone = challenge.filter(isSettled).length;
  const isEmpty = goals !== null && open.length + settled.length === 0;

  const row = (goal: GoalView) => (
    <GoalRow
      key={goal.id}
      goal={goal}
      busy={busyId === goal.id}
      justChecked={celebrate?.id === goal.id}
      xpGained={celebrate?.id === goal.id && celebrate.xp > 0 ? celebrate.xp : null}
      onCheckin={() => mark(goal.id, "POST")}
      onUndo={() => mark(goal.id, "DELETE")}
      onSave={async ({ title, cadence, target, reminderTime }) =>
        Boolean(
          await save(`/${goal.id}`, "PATCH", { title, cadence, target, reminderTime }, "Kaydedilemedi, tekrar dener misin?"),
        )
      }
      onDelete={async () => {
        await save(`/${goal.id}`, "DELETE", undefined, "Silinemedi, tekrar dener misin?");
      }}
    />
  );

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
          maxWidth: 600,
          width: "100%",
          margin: "0 auto",
          padding: "32px 20px 96px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44 }}>
          <h1 style={{ fontFamily: "var(--font-display)", color: "var(--gold-400)", fontSize: 24, margin: 0, textShadow: "0 2px 6px rgba(0,0,0,0.8)" }}>
            Hedeflerin
          </h1>
          {goals !== null && !adding && !isEmpty && (
            <Button size="sm" onClick={() => setAdding(true)} style={{ minHeight: 40 }}>
              Hedef ekle
            </Button>
          )}
        </div>

        {error && (
          <Card variant="glass" role="alert" style={{ ...panel, borderColor: "var(--state-danger)" }}>
            <p style={{ margin: 0, fontSize: 13 }}>{error}</p>
          </Card>
        )}

        {adding && (
          <Card variant="glass" style={panel}>
            <GoalForm initial={EMPTY_GOAL} submitLabel="Ekle" onSubmit={add} onCancel={() => setAdding(false)} />
          </Card>
        )}

        {session?.streakAtRisk && (
          <Card variant="glass" style={{ ...panel, borderColor: "var(--accent-gold)", padding: "12px 16px" }}>
            <p style={{ margin: 0, fontSize: 13 }}>
              {session.streak} günlük serin var. Korumak için bugün bir hedef işaretle.
            </p>
          </Card>
        )}

        {levelUp && (
          <Card variant="glass" role="status" style={{ ...panel, display: "flex", alignItems: "center", gap: 12, borderColor: "var(--accent-gold)" }}>
            <MascotStage state="happy" frame={false} size={56} />
            <p style={{ margin: 0, fontSize: 14, color: "var(--gold-400)", fontWeight: 700 }}>Seviye atladın! Artık {levelUp}. seviyesin.</p>
          </Card>
        )}

        {goals?.some((g) => g.reminderTime) && <ReminderHint />}

        {challenge.length > 0 && (
          <Link href="/challenge" style={{ textDecoration: "none" }}>
            <Card variant="glass" style={{ ...panel, display: "flex", justifyContent: "space-between", gap: 12, padding: "12px 16px", fontSize: 14 }}>
              <span>
                <strong>Challenge</strong> · bugün {challengeDone}/{challenge.length}
              </span>
              <span style={{ color: "var(--gold-400)", fontWeight: 700 }}>Aç</span>
            </Card>
          </Link>
        )}

        {failed && (
          <Card variant="glass" style={panel}>
            <p style={{ margin: "0 0 12px", fontSize: 14 }}>Hedefler yüklenemedi.</p>
            <Button size="sm" onClick={start}>
              Tekrar dene
            </Button>
          </Card>
        )}
        {goals === null && !failed && <p style={{ ...overScene, fontSize: 14 }}>Yükleniyor...</p>}

        {isEmpty && !adding && (
          <Card variant="glass" style={{ ...panel, textAlign: "center", padding: "32px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <MascotStage state="idle" frame={false} size={72} />
            <p style={{ margin: 0, fontSize: 15 }}>Henüz hedefin yok. Küçük bir şeyle başla.</p>
            <Button onClick={() => setAdding(true)}>Hedef ekle</Button>
          </Card>
        )}

        {open.map(row)}
        {goals !== null && settled.length > 0 && open.length === 0 && (
          <p style={{ ...overScene, margin: "4px 0", fontSize: 15, fontWeight: 700 }}>Bugünlük hepsi tamam.</p>
        )}
        {settled.length > 0 && open.length > 0 && (
          <h2 style={{ ...overScene, margin: "12px 0 0", fontSize: 14, fontWeight: 700 }}>Bugünlük tamam ({settled.length})</h2>
        )}
        {settled.map(row)}
      </main>
    </Scene>
  );
}
