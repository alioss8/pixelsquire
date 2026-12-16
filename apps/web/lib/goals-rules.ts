// Saf kurallar: veritabanına dokunmaz, bu yüzden test etmesi kolay.
import { formatInTimeZone } from "date-fns-tz";

export type Cadence = "DAILY" | "WEEKLY" | "ONCE";

const DAY_MS = 24 * 60 * 60 * 1000;

// Kullanıcının saat dilimine göre "bugün"ü, gece yarısı UTC olarak döndürür
// (Checkin.date bir @db.Date alanı, saat bilgisi tutmuyor).
export function todayFor(timezone: string, now: Date = new Date()): Date {
  const localDateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  return new Date(localDateStr + "T00:00:00Z");
}

// Hedefin "dönemi" nerede başlıyor? target bu dönemdeki toplam birimdir.
// DAILY → bugün, WEEKLY → bu haftanın pazartesisi, ONCE → başlangıç yok (tüm zamanlar).
export function periodStart(cadence: Cadence, today: Date): Date | null {
  if (cadence === "DAILY") return today;
  if (cadence === "WEEKLY") {
    const daysSinceMonday = (today.getUTCDay() + 6) % 7; // pazar=0 → 6
    return new Date(today.getTime() - daysSinceMonday * DAY_MS);
  }
  return null;
}

// Check-in sonrası ne olacak? totalAfter = bu check-in dahil dönem toplamı.
export function checkinEffects(input: { totalAfter: number; target: number; cadence: Cadence }) {
  return {
    // Hedefe kadar her birim XP kazandırır, hedefin üstü kazandırmaz.
    earnsXp: input.totalAfter <= input.target,
    // Tek seferlik görev hedefe tam ulaştığı an arşivlenir.
    archive: input.cadence === "ONCE" && input.totalAfter === input.target,
  };
}

// Geri alma sonrası ne olacak? Kural check-in'in aynası.
// dayAmountBefore = bugünkü satırın birimi, totalBefore = geri almadan önceki dönem toplamı.
export function undoEffects(input: {
  dayAmountBefore: number;
  totalBefore: number;
  target: number;
  cadence: Cadence;
  archived: boolean;
}) {
  return {
    deleteRow: input.dayAmountBefore === 1,
    losesXp: input.totalBefore <= input.target,
    unarchive: input.cadence === "ONCE" && input.archived,
  };
}

// Birden fazla not aynı güne düşerse alt alta eklenir.
export function mergeNote(existing: string | null | undefined, incoming: string | undefined) {
  if (!incoming) return existing ?? null;
  return existing ? `${existing}\n${incoming}` : incoming;
}

// ---------- Değerlendirme: hesap kodda, yorum LLM'de ----------
export const GOOD_RATIO = 0.7;

export type GoalStatus = "iyi" | "aksıyor" | "yeni" | "tamam" | "yetişir" | "bekliyor";

// Haftanın bugünden itibaren kalan günü (bugün dahil): pazartesi → 7, pazar → 1
export function daysLeftInWeek(today: Date): number {
  return 7 - ((today.getUTCDay() + 6) % 7);
}

export function evaluateGoal(g: {
  cadence: Cadence;
  target: number;
  doneCount: number; // son 7 günde yapılan gün
  doneAmount: number; // son 7 günde toplam birim
  trackedDays: number; // son 7 günden kaçında görev vardı
  weekTotal: number; // bu takvim haftasındaki toplam birim (WEEKLY için)
  daysLeftInWeek: number;
}): { ratio: number | null; status: GoalStatus } {
  if (g.cadence === "ONCE") {
    return { ratio: null, status: g.doneAmount > 0 ? "tamam" : "bekliyor" };
  }

  if (g.cadence === "WEEKLY") {
    const ratio = Math.min(1, g.weekTotal / g.target);
    if (g.weekTotal >= g.target) return { ratio, status: "tamam" };
    const remaining = g.target - g.weekTotal;
    return { ratio, status: remaining <= g.daysLeftInWeek ? "yetişir" : "aksıyor" };
  }

  // DAILY: bugün eklenmiş ve henüz yapılmamışsa yargılamıyoruz
  if (g.trackedDays <= 1 && g.doneAmount === 0) return { ratio: null, status: "yeni" };

  const ratio =
    g.target > 1
      ? Math.min(1, g.doneAmount / (g.target * g.trackedDays))
      : g.doneCount / g.trackedDays;
  return { ratio, status: ratio >= GOOD_RATIO ? "iyi" : "aksıyor" };
}

// Değerlendirmede konuşulacak görevler de kodda seçilir: model listeyi süzmez, sadece anlatır.
export const FOCUS_LIMIT = 3;

export function pickFocus<T extends { ratio: number | null; status: string }>(history: { goals: T[] }) {
  // Oransız "tamam" (tek seferlik görev) bitmiş demektir: %100 sayılır. Eşitlikte liste sırası korunur.
  const score = (g: T) => g.ratio ?? 1;
  return {
    good: history.goals
      .filter((g) => g.status === "iyi" || g.status === "tamam")
      .sort((a, b) => score(b) - score(a))
      .slice(0, FOCUS_LIMIT),
    lagging: history.goals
      .filter((g) => g.status === "aksıyor")
      .sort((a, b) => score(a) - score(b))
      .slice(0, FOCUS_LIMIT),
  };
}
