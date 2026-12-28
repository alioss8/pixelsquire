// Hatırlatma saatlerinin saf kuralları: ekran, API ve zamanlayıcı aynı yerden okur.
import { formatInTimeZone } from "date-fns-tz";

// Zamanlayıcı yarım saatte bir çalışır, bu yüzden seçilebilen saatler de yarım saatlik.
// 06:00'dan başlar ki listede en üstte gece yarısı değil sabah dursun.
export const REMINDER_TIMES: string[] = Array.from({ length: 48 }, (_, i) => {
  const minutes = (6 * 60 + i * 30) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 === 0 ? "00" : "30"}`;
});

// Yerel saati yarım saate yuvarlar: 09:41 → "09:30", 21:05 → "21:00"
export function localSlot(now: Date, timezone: string): string {
  const [hour, minute] = formatInTimeZone(now, timezone, "HH:mm").split(":");
  return `${hour}:${Number(minute) < 30 ? "00" : "30"}`;
}

// Aynı saate birden fazla görev düşerse tek bildirimde toplanır.
export function reminderMessage(titles: string[]): { title: string; body: string } {
  if (titles.length === 1) return { title: `⚔️ ${titles[0]}`, body: "Vakti geldi. Bitirince işaretlemeyi unutma." };
  return { title: `⚔️ ${titles.length} hedef seni bekliyor`, body: titles.join("\n") };
}
