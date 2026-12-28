"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Cadence } from "@/lib/goals-rules";
import { REMINDER_TIMES } from "@/lib/reminder-rules";

export type GoalDraft = { title: string; cadence: Cadence; target: number; reminderTime: string | null };

export const EMPTY_GOAL: GoalDraft = { title: "", cadence: "DAILY", target: 1, reminderTime: null };

const CADENCES: { value: Cadence; label: string; targetLabel: string }[] = [
  { value: "DAILY", label: "Her gün", targetLabel: "Günde kaç kez?" },
  { value: "WEEKLY", label: "Haftalık", targetLabel: "Haftada kaç gün?" },
  { value: "ONCE", label: "Tek seferlik", targetLabel: "Toplam kaç kez?" },
];

const labelStyle: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 700 };

const fieldStyle: React.CSSProperties = {
  width: "100%",
  minHeight: 44,
  boxSizing: "border-box",
  padding: "8px 10px",
  fontFamily: "var(--font-body)",
  fontSize: 16, // 16'nın altında iPhone alana dokununca sayfayı yakınlaştırıyor
  color: "var(--text-primary)",
  background: "var(--surface-card)",
  border: "var(--stroke-default) solid var(--border-default)",
  borderRadius: "var(--radius-none)",
};

// Ekleme ve düzenleme aynı formu kullanır.
export function GoalForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  children,
}: {
  initial: GoalDraft;
  submitLabel: string;
  onSubmit: (draft: GoalDraft) => Promise<boolean>; // false dönerse form açık kalır
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const cadence = CADENCES.find((c) => c.value === draft.cadence)!;
  const maxTarget = draft.cadence === "WEEKLY" ? 7 : 20;
  // Claude'dan daha büyük bir sayı verilmiş olabilir; düzenlerken kaybolmasın
  const targets = Array.from({ length: Math.max(maxTarget, initial.target) }, (_, i) => i + 1);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const ok = await onSubmit({ ...draft, title: draft.title.trim() });
    if (!ok) setSaving(false);
  }

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <label style={labelStyle}>
        Hedefin
        <Input
          autoFocus={!initial.title}
          value={draft.title}
          maxLength={120}
          placeholder="ör. 20 dakika yürüyüş"
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          style={{ fontSize: 16 }}
        />
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 12 }}>
        <label style={labelStyle}>
          Ne sıklıkla?
          <select
            value={draft.cadence}
            onChange={(e) => setDraft({ ...draft, cadence: e.target.value as Cadence, target: 1 })}
            style={fieldStyle}
          >
            {CADENCES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label style={labelStyle}>
          {cadence.targetLabel}
          <select value={draft.target} onChange={(e) => setDraft({ ...draft, target: Number(e.target.value) })} style={fieldStyle}>
            {targets.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label style={labelStyle}>
          Hatırlatma
          <select
            value={draft.reminderTime ?? ""}
            onChange={(e) => setDraft({ ...draft, reminderTime: e.target.value || null })}
            style={fieldStyle}
          >
            <option value="">Yok</option>
            {REMINDER_TIMES.map((time) => (
              <option key={time} value={time}>
                {time}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <Button type="submit" disabled={saving || !draft.title.trim()}>
          {saving ? "Kaydediliyor..." : submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} style={{ color: "var(--parchment-100)" }}>
          Vazgeç
        </Button>
        {children}
      </div>
    </form>
  );
}
