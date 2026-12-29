// Günlüğün saf kuralları. Veritabanı ve ağ yok.
export const DIARY_PAGE_SIZE = 30;

export type DiaryDay = { date: string; text: string }; // date: "2026-12-29"

export const toDateKey = (date: Date) => date.toISOString().slice(0, 10);
export const fromDateKey = (key: string) => new Date(`${key}T00:00:00Z`);

// Geçmiş günler sonradan düzeltilebilir, gelecek güne yazılamaz.
export function canWriteOn(date: string, today: string): boolean {
  return date <= today;
}

// İki hesap birleşirken aynı güne iki yazı düşerse hiçbiri kaybolmaz: alt alta eklenir.
export function mergeDiaryTexts(kept: string, incoming: string): string {
  return kept === incoming ? kept : `${kept}\n\n${incoming}`;
}

// Kaydedilen gün listede varsa güncellenir, yoksa eklenir; en yeni gün üstte.
export function withEntry(entries: DiaryDay[], entry: DiaryDay): DiaryDay[] {
  return [...entries.filter((e) => e.date !== entry.date), entry].sort((a, b) => b.date.localeCompare(a.date));
}
