"use client";

import { useState } from "react";
import { GoalForm, type GoalDraft } from "@/components/layout/GoalForm";
import { MascotStage } from "@/components/mascot/MascotStage";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { isCounter, isSettled, progressText, tapAction, type GoalView } from "@/lib/goal-list-rules";

const textButton: React.CSSProperties = {
  background: "none",
  border: "none",
  color: "var(--parchment-100)",
  fontFamily: "var(--font-body)",
  fontSize: 13,
  cursor: "pointer",
  minHeight: 44,
  padding: "0 8px",
  flexShrink: 0,
};

export function GoalRow({
  goal,
  busy,
  justChecked,
  xpGained,
  onCheckin,
  onUndo,
  onSave,
  onDelete,
}: {
  goal: GoalView;
  busy: boolean;
  justChecked: boolean;
  xpGained: number | null;
  onCheckin: () => void;
  onUndo: () => void;
  onSave: (draft: GoalDraft) => Promise<boolean>;
  onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const settled = isSettled(goal);
  const counter = isCounter(goal);
  const action = tapAction(goal);

  if (editing) {
    return (
      <Card variant="glass" style={{ background: "var(--surface-glass-strong)" }}>
        <GoalForm
          initial={goal}
          submitLabel="Kaydet"
          onCancel={() => setEditing(false)}
          onSubmit={async (draft) => {
            const ok = await onSave(draft);
            if (ok) setEditing(false);
            return ok;
          }}
        >
          <Button type="button" variant="danger" onClick={() => setConfirming(true)} style={{ marginLeft: "auto" }}>
            Sil
          </Button>
        </GoalForm>
        {confirming && (
          <div role="alert" style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--surface-glass-border)" }}>
            <p style={{ margin: "0 0 10px", fontSize: 13 }}>Hedef ve bütün geçmişi silinecek, geri alınamaz.</p>
            <div style={{ display: "flex", gap: 10 }}>
              <Button type="button" variant="danger" size="sm" onClick={onDelete}>
                Evet, sil
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)} style={{ color: "var(--parchment-100)" }}>
                Kalsın
              </Button>
            </div>
          </div>
        )}
      </Card>
    );
  }

  return (
    <Card
      variant="glass"
      style={{ background: "var(--surface-glass-strong)", display: "flex", alignItems: "center", gap: 14, padding: "14px 12px 14px 16px" }}
    >
      <div style={{ position: "relative", flexShrink: 0 }}>
        <button
          onClick={action === "undo" ? onUndo : onCheckin}
          disabled={busy || action === "none"}
          aria-label={counter ? `${goal.title}: ${goal.periodTotal}/${goal.target}, bir tane daha yaptım` : `${goal.title}: yaptım`}
          aria-pressed={counter ? undefined : goal.doneToday}
          style={{
            width: 44,
            height: 44,
            border: "2px solid var(--accent-gold)",
            borderRadius: "var(--radius-sm)",
            background: settled ? "var(--accent-gold)" : "transparent",
            color: settled ? "var(--text-on-gold)" : "var(--gold-400)",
            cursor: action === "none" ? "default" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--font-body)",
            fontWeight: 800,
            fontSize: settled ? 18 : 14,
          }}
        >
          {settled ? "✓" : counter ? `${goal.periodTotal}/${goal.target}` : ""}
        </button>
        {xpGained ? (
          <span
            style={{
              position: "absolute",
              top: -10,
              left: "50%",
              transform: "translateX(-50%)",
              fontFamily: "var(--font-body)",
              fontWeight: 800,
              fontSize: 12,
              color: "var(--gold-400)",
              textShadow: "0 1px 4px rgba(0,0,0,0.8)",
              whiteSpace: "nowrap",
              animation: "ps-xp-float 1.4s ease-out forwards",
              pointerEvents: "none",
            }}
          >
            +{xpGained} XP
          </span>
        ) : null}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.35, overflowWrap: "anywhere" }}>{goal.title}</div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 12, marginTop: 4, fontSize: 13, color: "var(--parchment-200)" }}>
          <span>{progressText(goal)}</span>
          {goal.reminderTime && <span>🔔 {goal.reminderTime}</span>}
          {goal.streak > 1 && <span style={{ color: "var(--gold-400)", fontWeight: 700 }}>🔥 {goal.streak} gün üst üste</span>}
          {counter && goal.doneToday && (
            <button
              onClick={onUndo}
              disabled={busy}
              aria-label={`${goal.title}: son işareti geri al`}
              style={{ ...textButton, minHeight: 32, margin: "-6px -8px", textDecoration: "underline" }}
            >
              Geri al
            </button>
          )}
        </div>
      </div>
      {justChecked && <MascotStage state="happy" frame={false} size={48} />}
      <button onClick={() => setEditing(true)} aria-label={`${goal.title}: düzenle`} style={textButton}>
        Düzenle
      </button>
      <style>{`@keyframes ps-xp-float{0%{opacity:0;transform:translate(-50%,4px);}20%{opacity:1;transform:translate(-50%,0);}80%{opacity:1;}100%{opacity:0;transform:translate(-50%,-14px);}}`}</style>
    </Card>
  );
}
