// Haftalık raporun saf kuralları. Hesap burada, yorum Gemini'de.
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { Cadence, GoalStatus } from "./goals-rules";

const DAY_MS = 24 * 60 * 60 * 1000;
export const REPORT_HOUR = 21; // rapor pazar bu saatte kapanır

export type ReportGoal = {
  id: string;
  title: string;
  cadence: Cadence;
  target: number;
  trackedDays: number;
  doneCount: number;
  doneAmount: number;
  weekTotal: number;
  ratio: number | null;
  status: GoalStatus;
  dayAmounts: Record<string, number>; // "2026-12-28" → o gün kaç kez
};

export type Outcome = "behind" | "onTrack" | "full" | "waiting";

export const OUTCOME_LABEL: Record<Outcome, string> = {
  behind: "aksadı",
  onTrack: "yolunda",
  full: "tam yapıldı",
  waiting: "yeni",
};

export function outcomeOf(g: Pick<ReportGoal, "status" | "ratio">): Outcome {
  if (g.status === "aksıyor") return "behind";
  if (g.status === "tamam" || (g.status === "iyi" && g.ratio === 1)) return "full";
  if (g.status === "yeni" || g.status === "bekliyor") return "waiting";
  return "onTrack";
}

export function countOutcomes(goals: Pick<ReportGoal, "status" | "ratio">[]): Record<Outcome, number> {
  const counts = { behind: 0, onTrack: 0, full: 0, waiting: 0 };
  for (const g of goals) counts[outcomeOf(g)]++;
  return counts;
}

// "7 hedef: 3 tam yapıldı, 2 yolunda, 2 aksadı"
export function summaryText(counts: Record<Outcome, number>): string {
  const order: Outcome[] = ["full", "onTrack", "behind", "waiting"];
  const total = order.reduce((sum, o) => sum + counts[o], 0);
  return `${total} hedef: ${order.filter((o) => counts[o] > 0).map((o) => `${counts[o]} ${OUTCOME_LABEL[o]}`).join(", ")}`;
}

// Aksayanlar üstte; aynı gruptakiler eklenme sırasını korur.
export function sortForReport<T extends Pick<ReportGoal, "status" | "ratio">>(goals: T[]): T[] {
  const rank: Record<Outcome, number> = { behind: 0, onTrack: 1, full: 2, waiting: 3 };
  return [...goals].sort((a, b) => rank[outcomeOf(a)] - rank[outcomeOf(b)]);
}

// "9/21", "6/7 gün", "haftada 2/4", "yapıldı"
export function scoreText(g: Pick<ReportGoal, "cadence" | "target" | "trackedDays" | "doneCount" | "doneAmount" | "weekTotal">): string {
  if (g.cadence === "ONCE") return g.doneAmount > 0 ? "yapıldı" : "bekliyor";
  if (g.cadence === "WEEKLY") return `haftada ${g.weekTotal}/${g.target}`;
  return g.target > 1 ? `${g.doneAmount}/${g.target * g.trackedDays}` : `${g.doneCount}/${g.trackedDays} gün`;
}

export type DayMark = "done" | "partial" | "missed" | "untracked";

// Yedi günün kareleri. Sadece günlük hedefte boş gün "kaçtı" sayılır; haftalıkta boş gün normaldir.
export function dayMarks(g: Pick<ReportGoal, "cadence" | "target" | "trackedDays" | "dayAmounts">, to: string): { date: string; mark: DayMark }[] {
  const end = new Date(`${to}T00:00:00Z`).getTime();
  return Array.from({ length: 7 }, (_, i) => {
    const daysAgo = 6 - i;
    const date = new Date(end - daysAgo * DAY_MS).toISOString().slice(0, 10);
    const amount = g.dayAmounts[date] ?? 0;
    if (amount > 0) return { date, mark: g.cadence === "DAILY" && amount < g.target ? "partial" : "done" };
    return { date, mark: g.cadence !== "DAILY" || daysAgo >= g.trackedDays ? "untracked" : "missed" };
  });
}

// Kapanmış son haftanın pazarı: pazar 21:00'den sonra bugün, diğer zamanlarda bir önceki pazar.
export function lastFinishedSunday(timezone: string, now: Date = new Date()): Date {
  const today = new Date(formatInTimeZone(now, timezone, "yyyy-MM-dd") + "T00:00:00Z");
  const weekday = today.getUTCDay(); // pazar = 0
  if (weekday === 0 && Number(formatInTimeZone(now, timezone, "H")) >= REPORT_HOUR) return today;
  return new Date(today.getTime() - (weekday || 7) * DAY_MS);
}

// Yorum hafta kapanmadan yazıldıysa eksik günlere bakmıştır; gösterilmez, yeniden yazılır.
export function isReviewStale(createdAt: Date, sunday: Date, timezone: string): boolean {
  const closedAt = fromZonedTime(`${sunday.toISOString().slice(0, 10)}T${REPORT_HOUR}:00:00`, timezone);
  return createdAt < closedAt;
}
