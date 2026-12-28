// Haftalık değerlendirme kuralları (saf, testli). Veritabanı ve ağ yok.
import { WEEKLY_REVIEW_PROMPT } from "./coach-prompt";
import { periodStart } from "./goals-rules";

export const WEEKLY_REVIEW_MODEL = "gemini-flash-lite-latest";
export const WEEKLY_REVIEW_TIMEOUT_MS = 30_000;

// Önbellek anahtarı: kullanıcının yerel "bugün"ünün haftasının pazartesisi (UTC gece yarısı)
export function weekStartFor(today: Date): Date {
  return periodStart("WEEKLY", today)!;
}

export const formatWeekStart = (weekStart: Date) => weekStart.toISOString().slice(0, 10);

// WEEKLY_REVIEW_PROMPT araç çağıran ajanlar için yazıldı (get_weekly_history). Gemini araç çağırmıyor:
// aracın çıktısını (describeHistory) aynı biçimde prompt'a ekliyoruz, kurallar tek yerde kalıyor.
export function buildWeeklyReviewPrompt(historyText: string) {
  return `${WEEKLY_REVIEW_PROMPT}

## get_weekly_history çıktısı (aracı zaten çağırdım, bunu kullan)
${historyText}

Değerlendirmeyi şimdi yaz. Düz metin; başlık, madde işareti ve Markdown kullanma.`;
}

// Model cevabını temizler; boşsa null (boş metni önbelleğe almayız)
export function cleanReviewText(raw: string | undefined | null): string | null {
  const text = (raw ?? "").replace(/```[a-z]*\n?/gi, "").trim();
  return text ? text : null;
}

// Check-in notları kişisel olabilir: Gemini'ye sadece hedef adları ve sayılar gider.
export function withoutNotes<G extends { notes: unknown[] }, H extends { goals: G[] }>(history: H): H {
  return { ...history, goals: history.goals.map((g) => ({ ...g, notes: [] })) };
}
