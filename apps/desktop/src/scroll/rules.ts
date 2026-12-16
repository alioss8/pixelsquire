// Pazar parşömeni kuralları (saf, testli).
export const SCROLL_HOUR = 20

// Haftanın anahtarı: o haftanın pazartesisi (yerel tarih)
export function weekKey(date: Date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`
}

// Sadece pazar 20:00–24:00: pazartesi sunucu artık yeni haftayı anlatır
export function shouldOfferScroll(now: Date, lastShownWeek: string | null) {
  return now.getDay() === 0 && now.getHours() >= SCROLL_HOUR && lastShownWeek !== weekKey(now)
}
