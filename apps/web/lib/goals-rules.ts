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
