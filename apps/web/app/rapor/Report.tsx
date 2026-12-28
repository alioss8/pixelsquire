"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Nav } from "@/components/layout/Nav";
import { MascotStage } from "@/components/mascot/MascotStage";
import { Scene } from "@/components/mascot/Scene";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  countOutcomes,
  dayMarks,
  OUTCOME_LABEL,
  outcomeOf,
  scoreText,
  sortForReport,
  type DayMark,
  type Outcome,
  type ReportGoal,
} from "@/lib/report-rules";
import { ensureSession, type SessionSummary } from "@/lib/session";

type View = "finished" | "recent";
type ReportData = { from: string; to: string; goals: ReportGoal[] };
type Review = { state: "loading" | "failed" | "empty" } | { state: "ok"; text: string };

const VIEWS: { value: View; label: string }[] = [
  { value: "finished", label: "Biten hafta" },
  { value: "recent", label: "Son 7 gün" },
];

const panel: React.CSSProperties = { background: "var(--surface-glass-strong)" };

const OUTCOME_COLOR: Record<Outcome, string> = {
  behind: "#f0907f",
  onTrack: "var(--gold-400)",
  full: "#a9cf8b",
  waiting: "var(--parchment-200)",
};

const MARK_STYLE: Record<DayMark, React.CSSProperties> = {
  done: { background: "var(--accent-gold)", borderColor: "var(--accent-gold)" },
  partial: { background: "linear-gradient(to top, var(--accent-gold) 50%, transparent 50%)", borderColor: "var(--accent-gold)" },
  missed: { borderColor: "var(--tan-500)" },
  untracked: { borderColor: "transparent", background: "rgba(243,230,208,0.08)" },
};
const MARK_LABEL: Record<DayMark, string> = { done: "yapıldı", partial: "yarım", missed: "yapılmadı", untracked: "işaret yok" };

const dayName = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("tr-TR", { weekday: "short", timeZone: "UTC" });
const longDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" });

function GoalLine({ goal, to }: { goal: ReportGoal; to: string }) {
  const outcome = outcomeOf(goal);
  return (
    <li style={{ padding: "14px 0", borderTop: "1px solid var(--surface-glass-border)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 15 }}>
        <span style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{goal.title}</span>
        <span style={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{scoreText(goal)}</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 8 }}>
        <ol aria-label="Günler" style={{ display: "flex", gap: 6, margin: 0, padding: 0, listStyle: "none" }}>
          {dayMarks(goal, to).map(({ date, mark }) => (
            <li key={date} title={`${longDate(date)}: ${MARK_LABEL[mark]}`} style={{ textAlign: "center", width: 24 }}>
              <span aria-label={`${longDate(date)}: ${MARK_LABEL[mark]}`} role="img" style={{ display: "block", width: 18, height: 18, margin: "0 auto 2px", border: "2px solid", ...MARK_STYLE[mark] }} />
              <span aria-hidden style={{ fontSize: 11, color: "var(--parchment-200)" }}>{dayName(date)}</span>
            </li>
          ))}
        </ol>
        <span style={{ fontSize: 13, fontWeight: 700, color: OUTCOME_COLOR[outcome] }}>{OUTCOME_LABEL[outcome]}</span>
      </div>
    </li>
  );
}

export function Report() {
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [view, setView] = useState<View>("finished");
  const [reports, setReports] = useState<Partial<Record<View, ReportData>>>({});
  const [failed, setFailed] = useState(false);
  const [review, setReview] = useState<Review>({ state: "loading" });

  async function loadReports() {
    const load = async (v: View) => {
      const res = await fetch(`/api/v1/report?view=${v}`, { credentials: "include" });
      if (!res.ok) throw new Error("report failed");
      return (await res.json()) as ReportData;
    };
    const [finished, recent] = await Promise.all([load("finished"), load("recent")]);
    setReports({ finished, recent });
    setFailed(false);
    // Kapanmış haftası olmayan yeni kullanıcı boş sekmeye düşmesin
    if (finished.goals.length === 0) setView("recent");
  }

  async function loadReview() {
    try {
      const res = await fetch("/api/v1/coach/weekly-review", { credentials: "include" });
      if (res.status === 404) return setReview({ state: "empty" });
      if (!res.ok) throw new Error("review failed");
      setReview({ state: "ok", text: (await res.json()).text });
    } catch {
      setReview({ state: "failed" });
    }
  }

  function start() {
    ensureSession()
      .then((s) => {
        setSession(s);
        loadReview(); // yavaş olabilir, rakamları bekletmesin
        return loadReports();
      })
      .catch(() => setFailed(true));
  }

  useEffect(start, []);

  const report = reports[view];
  const counts = report && countOutcomes(report.goals);

  return (
    <Scene>
      <Nav user={session?.user ?? null} level={session?.level} xpIntoLevel={session?.xpIntoLevel} xpForNextLevel={session?.xpForNextLevel} />
      <main
        style={{ flex: 1, maxWidth: 600, width: "100%", margin: "0 auto", padding: "32px 20px 96px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 14 }}
      >
        <h1 style={{ fontFamily: "var(--font-display)", color: "var(--gold-400)", fontSize: 24, margin: 0, textShadow: "0 2px 6px rgba(0,0,0,0.8)" }}>
          Haftalık rapor
        </h1>

        <div role="group" aria-label="Dönem" style={{ display: "flex", gap: 8 }}>
          {VIEWS.map((v) => (
            <button
              key={v.value}
              aria-pressed={view === v.value}
              onClick={() => setView(v.value)}
              style={{
                minHeight: 44,
                padding: "8px 16px",
                fontFamily: "var(--font-body)",
                fontWeight: 700,
                fontSize: 14,
                cursor: "pointer",
                border: "1px solid var(--accent-gold)",
                background: view === v.value ? "var(--accent-gold)" : "var(--surface-glass-strong)",
                color: view === v.value ? "var(--text-on-gold)" : "var(--parchment-100)",
              }}
            >
              {v.label}
            </button>
          ))}
        </div>

        {failed && (
          <Card variant="glass" style={panel}>
            <p style={{ margin: "0 0 12px", fontSize: 14 }}>Rapor yüklenemedi.</p>
            <Button size="sm" onClick={start}>
              Tekrar dene
            </Button>
          </Card>
        )}
        {!report && !failed && <p style={{ margin: 0, fontSize: 14, textShadow: "0 1px 4px rgba(0,0,0,0.9)" }}>Yükleniyor...</p>}

        {report && counts && report.goals.length === 0 && (
          <Card variant="glass" style={panel}>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
              {view === "finished" ? (
                "O hafta takip edilen bir hedef yoktu."
              ) : (
                <>
                  Raporda gösterilecek hedef yok.{" "}
                  <Link href="/quests" style={{ color: "var(--gold-400)" }}>
                    İlk hedefini ekle
                  </Link>
                </>
              )}
            </p>
          </Card>
        )}

        {report && counts && report.goals.length > 0 && (
          <Card variant="glass" style={panel}>
            <p style={{ margin: 0, fontSize: 14 }}>
              {longDate(report.from)} - {longDate(report.to)}
            </p>
            <dl style={{ display: "flex", flexWrap: "wrap", columnGap: 28, rowGap: 12, margin: "14px 0 18px" }}>
              {(["full", "onTrack", "behind", "waiting"] as const)
                .filter((o) => o !== "waiting" || counts.waiting > 0)
                .map((o) => (
                  <div key={o} style={{ display: "flex", flexDirection: "column-reverse" }}>
                    <dt style={{ fontSize: 13 }}>{OUTCOME_LABEL[o]}</dt>
                    <dd style={{ margin: 0, fontSize: 28, fontWeight: 800, lineHeight: 1.1, color: OUTCOME_COLOR[o] }}>{counts[o]}</dd>
                  </div>
                ))}
            </dl>
            <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
              {sortForReport(report.goals).map((g) => (
                <GoalLine key={g.id} goal={g} to={report.to} />
              ))}
            </ul>
          </Card>
        )}

        {view === "finished" && report && report.goals.length > 0 && review.state !== "empty" && (
          <Card variant="glass" style={panel} aria-live="polite">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <MascotStage state={review.state === "loading" ? "talk" : "idle"} frame={false} size={56} />
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Şövalyenin yorumu</h2>
            </div>
            {review.state === "loading" && <p style={{ margin: "10px 0 0", fontSize: 14 }}>Haftana bakıyor, birkaç saniye sürebilir...</p>}
            {review.state === "failed" && (
              <>
                <p style={{ margin: "10px 0 12px", fontSize: 14 }}>Yorum şu an yazılamadı.</p>
                <Button
                  size="sm"
                  onClick={() => {
                    setReview({ state: "loading" });
                    loadReview();
                  }}
                >
                  Tekrar dene
                </Button>
              </>
            )}
            {review.state === "ok" && (
              <>
                <p style={{ margin: "10px 0 14px", fontSize: 15, lineHeight: 1.65, whiteSpace: "pre-line" }}>{review.text}</p>
                <p style={{ margin: 0, fontSize: 12, color: "var(--parchment-200)" }}>
                  Yapay zekâ (Gemini) yazdı. Ona sadece hedef adların ve sayılar gider, notların gitmez.
                </p>
              </>
            )}
          </Card>
        )}
      </main>
    </Scene>
  );
}
