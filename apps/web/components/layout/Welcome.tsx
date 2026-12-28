"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MascotStage } from "@/components/mascot/MascotStage";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

const DEMO_XP = 10; // lib/xp.ts > XP_PER_CHECKIN ile aynı; o dosya veritabanına bağlı olduğu için buraya alınamıyor

// İlk kez gelen kişinin gördüğü ekran: örnek hedefi işaretleyerek uygulamayı dener.
// Örnek hiçbir yere kaydedilmez; gerçek hedef ancak formdan eklenir.
export function Welcome() {
  const router = useRouter();
  const [demoDone, setDemoDone] = useState(false);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: title.trim(), cadence: "DAILY" }),
      });
      if (!res.ok) throw new Error("create failed");
      router.push("/quests");
    } catch {
      setError("Hedef eklenemedi, tekrar dener misin?");
      setSaving(false);
    }
  }

  return (
    <Card
      variant="glass"
      style={{ width: "100%", boxSizing: "border-box", background: "var(--surface-glass-strong)", display: "flex", flexDirection: "column", gap: 18 }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <MascotStage state={demoDone ? "happy" : "idle"} frame={false} size={84} />
        <p aria-live="polite" style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
          {demoDone
            ? "Bu kadar! İşaretledikçe XP kazanır, seviye atlarsın. Şimdi sıra senin hedefinde."
            : "Nasıl çalıştığını gör: aşağıdaki örneği işaretle."}
        </p>
      </div>

      <button
        type="button"
        role="checkbox"
        aria-checked={demoDone}
        onClick={() => setDemoDone((v) => !v)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          width: "100%",
          padding: 14,
          textAlign: "left",
          cursor: "pointer",
          fontFamily: "var(--font-body)",
          color: "var(--text-primary)",
          background: "var(--surface-card)",
          border: `var(--stroke-default) solid ${demoDone ? "var(--accent-gold)" : "var(--border-strong)"}`,
        }}
      >
        <span
          aria-hidden
          style={{
            width: 32,
            height: 32,
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 18,
            border: "2px solid var(--accent-gold)",
            borderRadius: "var(--radius-sm)",
            background: demoDone ? "var(--accent-gold)" : "transparent",
            color: "var(--text-on-gold)",
          }}
        >
          {demoDone ? "✓" : ""}
        </span>
        <span style={{ flex: 1, fontSize: 15, fontWeight: 700 }}>10 sayfa kitap oku</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: demoDone ? "var(--gold-400)" : "var(--tan-400)" }}>
          {demoDone ? `+${DEMO_XP} XP` : "Örnek"}
        </span>
      </button>

      {adding ? (
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <label style={{ fontSize: 13, fontWeight: 700 }}>
            Her gün ne yapmak istiyorsun?
            <Input
              autoFocus
              value={title}
              maxLength={120}
              placeholder="ör. 20 dakika yürüyüş"
              onChange={(e) => setTitle(e.target.value)}
              style={{ marginTop: 6, fontSize: 16 }}
            />
          </label>
          {error && (
            <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--gold-400)" }}>
              {error}
            </p>
          )}
          <Button type="submit" size="lg" disabled={saving || !title.trim()}>
            {saving ? "Ekleniyor..." : "Ekle"}
          </Button>
        </form>
      ) : (
        <Button size="lg" onClick={() => setAdding(true)}>
          İlk hedefini ekle
        </Button>
      )}
    </Card>
  );
}
