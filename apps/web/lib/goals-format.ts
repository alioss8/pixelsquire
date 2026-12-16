// Görevleri sohbet ajanlarının okuyacağı düz metne çevirir (MCP araçları kullanır). Saf fonksiyonlar.
import { pickFocus } from "./goals-rules";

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
  weekTotal?: number;
  daysLeftInWeek?: number;
}) {
  if (g.cadence === "WEEKLY")
    return `bu hafta ${g.weekTotal ?? 0}/${g.target} (haftada ${g.daysLeftInWeek ?? "?"} gün kaldı)`;
  const days = `${g.doneCount}/${g.trackedDays} gün`;
  return g.target > 1 ? `${days}, ${g.doneAmount}/${g.target * g.trackedDays} birim` : days;
}

// "%57 → aksıyor" gibi hazır etiket: model oran hesaplamaz, bunu okur
export function statusLabel(g: { ratio: number | null; status: string }) {
  return g.ratio === null ? g.status : `%${Math.round(g.ratio * 100)} → ${g.status}`;
}

// Odak satırı: model sayıyı ve hedefin tamamını buradan okur, küçültmeye ya da hesaplamaya gerek kalmaz.
function focusLine(g: Parameters<typeof progressLine>[0] & { title: string; ratio: number | null; status: string }) {
  const target = g.cadence === "DAILY" ? `günde ${g.target}` : g.cadence === "WEEKLY" ? `haftada ${g.target}` : `${g.target}`;
  return `- ${g.title}: ${progressLine(g)} [${statusLabel(g)}], tam hedef: ${target}`;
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
    weekTotal: number;
    daysLeftInWeek: number;
    ratio: number | null;
    status: string;
  }[];
}) {
  const lines = h.goals.map(
    (g) =>
      `${g.title} (${g.cadence}, eklendi: ${g.createdDate}): ${progressLine(g)} [${statusLabel(g)}] — ${g.doneDates.join(", ") || "hiç"}` +
      (g.notes.length
        ? `\n   notlar: ${g.notes.map((n) => `${n.date}: ${n.note.replace(/\n/g, " / ")}`).join("; ")}`
        : ""),
  );
  const { good, lagging } = pickFocus(h);
  const focus = (goals: typeof h.goals) => (goals.length ? goals.map(focusLine) : ["- yok"]);
  return [
    `${h.from} → ${h.to}`,
    ...lines,
    "",
    "## Odak",
    "İyi gidenler:",
    ...focus(good),
    "Aksayanlar:",
    ...focus(lagging),
  ].join("\n");
}
