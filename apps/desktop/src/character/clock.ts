// Saat aralıkları (saf). Dakika = gece yarısından itibaren.
export const minuteOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes()

// [start, end) aralığında mı? Gece yarısını aşan aralıkları da destekler (23:00–07:00).
export function inRange(minute: number, start: number, end: number) {
  if (start === end) return false
  return start < end ? minute >= start && minute < end : minute >= start || minute < end
}
