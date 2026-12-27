"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { successTarget } from "@/lib/challenge-rules";

type TaskDraft = { title: string; cue: string; minimum: string };

const STARTER: TaskDraft[] = [
  { title: "15 dk İngilizce", cue: "İşe başlamadan önce", minimum: "5 dk sesli konuşma" },
  { title: "30 dk yürüyüş ya da antrenman", cue: "Akşamüstü", minimum: "10 dk yürüyüş" },
  { title: "10 sayfa kitap ya da Vagabond", cue: "Yatmadan önce", minimum: "2 sayfa" },
];
const EMPTY: TaskDraft = { title: "", cue: "", minimum: "" };
const DAY_OPTIONS = [7, 14, 21, 30];
const MAX_TASKS = 5;

// Tarayıcının yerel gününü "2026-12-28" biçiminde verir (toISOString gece yarısından sonra dünü verirdi)
function localDate(offsetDays: number) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 700, color: "var(--parchment-100)" };

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={{
        fontFamily: "var(--font-body)",
        fontWeight: 700,
        fontSize: 13,
        minHeight: 40,
        padding: "8px 14px",
        cursor: "pointer",
        border: `1px solid ${active ? "var(--accent-gold)" : "var(--border-strong)"}`,
        background: active ? "var(--accent-gold)" : "transparent",
        color: active ? "var(--text-on-gold)" : "var(--parchment-100)",
      }}
    >
      {children}
    </button>
  );
}

export function ChallengeForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [title, setTitle] = useState("14 gün disiplin");
  const [days, setDays] = useState(14);
  const [startOffset, setStartOffset] = useState(1);
  const [tasks, setTasks] = useState<TaskDraft[]>(STARTER);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filled = tasks.filter((t) => t.title.trim());

  function edit(index: number, patch: Partial<TaskDraft>) {
    setTasks((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title, days, startDate: localDate(startOffset), tasks: filled }),
      });
      if (!res.ok) throw new Error("create failed");
      await onCreated();
    } catch {
      setError("Challenge başlatılamadı kral, tekrar dener misin?");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Card variant="glass" style={{ background: "var(--surface-glass-strong)", display: "flex", flexDirection: "column", gap: 14 }}>
        <label style={labelStyle}>
          Adı
          <Input value={title} maxLength={60} required onChange={(e) => setTitle(e.target.value)} style={{ marginTop: 6 }} />
        </label>
        <div>
          <div style={labelStyle}>Kaç gün?</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
            {DAY_OPTIONS.map((n) => (
              <Choice key={n} active={days === n} onClick={() => setDays(n)}>
                {n} gün
              </Choice>
            ))}
          </div>
        </div>
        <div>
          <div style={labelStyle}>Ne zaman başlıyor?</div>
          <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
            <Choice active={startOffset === 0} onClick={() => setStartOffset(0)}>
              Bugün
            </Choice>
            <Choice active={startOffset === 1} onClick={() => setStartOffset(1)}>
              Yarın
            </Choice>
          </div>
        </div>
      </Card>

      {tasks.map((t, i) => (
        <Card key={i} variant="glass" style={{ background: "var(--surface-glass-strong)", display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ ...labelStyle, color: "var(--accent-gold)" }}>{i + 1}. görev</span>
            {tasks.length > 1 && (
              <button
                type="button"
                onClick={() => setTasks((prev) => prev.filter((_, j) => j !== i))}
                style={{ background: "none", border: "none", color: "var(--parchment-100)", cursor: "pointer", fontSize: 13, minHeight: 40, padding: "0 8px" }}
              >
                Çıkar
              </button>
            )}
          </div>
          <Input aria-label="Görev" placeholder="Ne yapacaksın?" value={t.title} maxLength={120} onChange={(e) => edit(i, { title: e.target.value })} />
          <Input aria-label="Ne zaman" placeholder="Ne zaman? (ör. kahvaltıdan sonra)" value={t.cue} maxLength={60} onChange={(e) => edit(i, { cue: e.target.value })} />
          <Input aria-label="Kötü günün asgarisi" placeholder="Kötü günün asgarisi (ör. 5 dk)" value={t.minimum} maxLength={80} onChange={(e) => edit(i, { minimum: e.target.value })} />
        </Card>
      ))}

      {tasks.length < MAX_TASKS && (
        <Button type="button" variant="ghost" onClick={() => setTasks((prev) => [...prev, EMPTY])} style={{ background: "var(--surface-glass-strong)", color: "var(--parchment-100)" }}>
          Görev ekle
        </Button>
      )}

      <Card variant="glass" style={{ background: "var(--surface-glass-strong)" }}>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7, color: "var(--parchment-100)", listStyle: "disc" }}>
          <li>Bütün görevleri işaretlersen gün sayılır. Kötü günde asgarisi yeter.</li>
          <li>Kaçan gün sayacı sıfırlamaz, ama iki gün üst üste kaçırmak yok.</li>
          <li>
            Hedef: {days} günün {successTarget(days)} tanesi.
          </li>
        </ul>
      </Card>

      {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--gold-400)" }}>{error}</p>}
      <Button type="submit" size="lg" disabled={saving || filled.length === 0 || !title.trim()}>
        {saving ? "Başlatılıyor..." : "Challenge'ı başlat"}
      </Button>
    </form>
  );
}
