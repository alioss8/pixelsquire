// Görevleri sohbet ajanlarının okuyacağı düz metne çevirir (MCP araçları kullanır). Saf fonksiyonlar.
type Cadence = "DAILY" | "WEEKLY" | "ONCE";

const CADENCE_TR: Record<Cadence, string> = { DAILY: "günlük", WEEKLY: "haftalık", ONCE: "tek seferlik" };

export function describeGoal(g: {
  id: string;
  title: string;
  cadence: Cadence;
  target: number;
  streak?: number;
  doneToday?: boolean;
  periodTotal?: number;
  periodDone?: boolean;
}) {
  const done = (g.periodDone ?? g.doneToday) ? "✅" : "⬜";
  const target =
    g.target > 1
      ? `, ${g.periodTotal ?? 0}/${g.target}${g.cadence === "WEEKLY" ? " bu hafta" : g.cadence === "DAILY" ? " bugün" : ""}`
      : "";
  const streak = g.streak ? `, seri: ${g.streak}` : "";
  return `${done} ${g.title} (${CADENCE_TR[g.cadence]}${target}${streak}) [id: ${g.id}]`;
}

// WEEKLY'de target haftalık toplamdır; DAILY'de günlük.
export function progressLine(g: {
  cadence: Cadence;
  doneCount: number;
  trackedDays: number;
  target: number;
  doneAmount: number;
}) {
  if (g.cadence === "WEEKLY") return `son 7 günde ${g.doneAmount} birim (hedef: haftada ${g.target})`;
  const days = `${g.doneCount}/${g.trackedDays} gün`;
  return g.target > 1 ? `${days}, ${g.doneAmount}/${g.target * g.trackedDays} birim` : days;
}

export function describeHistory(h: {
  from: string;
  to: string;
  goals: {
    title: string;
    cadence: Cadence;
    createdDate: string;
    doneDates: string[];
    doneCount: number;
    trackedDays: number;
    target: number;
    doneAmount: number;
    notes: { date: string; note: string }[];
  }[];
}) {
  const lines = h.goals.map(
    (g) =>
      `${g.title} (${g.cadence}, eklendi: ${g.createdDate}): ${progressLine(g)} — ${g.doneDates.join(", ") || "hiç"}` +
      (g.notes.length
        ? `\n   notlar: ${g.notes.map((n) => `${n.date}: ${n.note.replace(/\n/g, " / ")}`).join("; ")}`
        : ""),
  );
  return `${h.from} → ${h.to}\n` + lines.join("\n");
}
