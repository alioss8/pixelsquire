// Saf kurallar: veritabanına dokunmaz, bu yüzden test etmesi kolay.
import { formatInTimeZone } from "date-fns-tz";

export type Cadence = "DAILY" | "WEEKLY" | "ONCE";

// Kullanıcının saat dilimine göre "bugün"ü, gece yarısı UTC olarak döndürür
// (Checkin.date bir @db.Date alanı, saat bilgisi tutmuyor).
export function todayFor(timezone: string, now: Date = new Date()): Date {
  const localDateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  return new Date(localDateStr + "T00:00:00Z");
}

// Check-in sonrası ne olacak? amountAfter = bu check-in'den SONRAKİ birim sayısı.
export function checkinEffects(input: {
  amountAfter: number;
  target: number;
  cadence: Cadence;
}) {
  return {
    // Hedefe kadar her birim XP kazandırır, hedefin üstü kazandırmaz.
    earnsXp: input.amountAfter <= input.target,
    // Tek seferlik görev hedefe tam ulaştığı an arşivlenir.
    archive: input.cadence === "ONCE" && input.amountAfter === input.target,
  };
}

// Geri alma sonrası ne olacak? amountBefore = geri almadan ÖNCEKİ birim sayısı.
// Kural check-in'in aynası: o birim XP kazandırdıysa, geri alınca XP de geri gider.
export function undoEffects(input: {
  amountBefore: number;
  target: number;
  cadence: Cadence;
  archived: boolean;
}) {
  return {
    deleteRow: input.amountBefore === 1,
    losesXp: input.amountBefore <= input.target,
    unarchive: input.cadence === "ONCE" && input.archived,
  };
}
