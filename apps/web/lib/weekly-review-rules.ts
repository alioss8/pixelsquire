// Haftalık değerlendirme kuralları (saf, testli). Veritabanı ve ağ yok.
import { createHash } from "node:crypto";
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

## Bu değerlendirme için ek kurallar (yukarıdakilerle çelişirse BUNLAR geçerli)
- Hafta BİTTİ. "Haftayı güçlü kapat" gibi cümleler kurma; öneriyi yeni haftanın başı için yaz.
- "Yarın" ve "bugün" yazma: yorum haftanın herhangi bir günü okunabilir. Öneriye "Yeni haftaya ... başla" gibi gir.
- "iyi" ya da "tamam" etiketli görev yoksa iyi giden varmış gibi yazma: zor bir hafta olduğunu tek kısa cümleyle söyle
  ve en çok yapılan TEK görevi sayısıyla an.
- Aksayan görevlerin hepsini sayma, en fazla 3 tanesini seç.
- Tarihlerin hangi güne denk geldiğini yazma (pazartesi, salı gibi); listede gün adı yok.

## Üslup
- Yakın bir arkadaşın mesaj atar gibi yaz: "sen" diye konuş, kısa ve düz cümleler kur, en fazla 60 kelime.
- Yüzde yazma, sayıyı günlük dille söyle: "4 gün", "6 başvuru", "4 antrenmanın 1'i".
- Rapor dili kullanma: "gerçekleşti", "bulunmuyor", "tamamlanan", "odaklanabildin", "eksiksiz", "birim", "görev" yazma.
- Görev adını olduğu gibi kopyalama, saat ve parantezleri at: "Kariyer bloğu (09:30-13:00)" → "kariyer bloğu".
- Öneri en fazla iki iş içersin. Suçlama yok, abartılı övgü yok, ünlem yok.

Örnek (SADECE üslup için, içindeki işleri ve sayıları kullanma):
"Zor bir haftaydı. En çok gitara vakit ayırmışsın: 5 gün, 7 parça.

Koşu 2 günde kaldı, erken yatmayı da 7 günün 1'inde tutturmuşsun.

Yeni haftaya gitarla başla, ilk akşamdan 23:00'te yatakta ol."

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

// Prompt'un özeti: içinde hem rakamlar hem kurallar var, biri değişirse özet de değişir.
export function hashInput(prompt: string): string {
  return createHash("sha256").update(prompt).digest("hex");
}
