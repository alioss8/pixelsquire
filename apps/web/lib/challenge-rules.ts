// Challenge'ın saf kuralları: takvim ve sayım burada, veritabanı lib/challenges.ts'te.
//
// - Bir gün, bütün görevler işaretlendiyse sayılır (kötü günde asgarisini yapmak yeter).
// - Kaçan gün sayacı sıfırlamaz.
// - İki gün üst üste kaçırmak yok: dün kaçtıysa bugün "kritik" gündür.
const DAY_MS = 24 * 60 * 60 * 1000;

export const SUCCESS_SHARE = 0.8; // 14 günün 11'i

export type DayState = "tamam" | "kaçtı" | "bugün" | "gelecek";
export type ChallengePhase = "başlamadı" | "sürüyor" | "bitti";
export type ChallengeMood = "normal" | "tamam" | "kritik" | "dönüş" | "başardı" | "bitti";

export type ChallengeDay = { date: string; state: DayState; done: number };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);

export function successTarget(days: number): number {
  return Math.max(1, Math.floor(days * SUCCESS_SHARE));
}

// Başlangıç bugün ile 30 gün sonrası arasında olmalı: geçmişe başlatınca kaçmış günlerle açılırdı.
export function isValidStart(startDate: Date, today: Date): boolean {
  return startDate >= today && startDate <= addDays(today, 30);
}

export function summarizeChallenge(input: {
  startDate: Date;
  days: number;
  today: Date;
  tasks: { doneDates: string[] }[];
}) {
  const { startDate, days, today, tasks } = input;
  const daysPassed = Math.round((today.getTime() - startDate.getTime()) / DAY_MS);
  const phase: ChallengePhase = daysPassed < 0 ? "başlamadı" : daysPassed >= days ? "bitti" : "sürüyor";

  const calendar: ChallengeDay[] = Array.from({ length: days }, (_, i) => {
    const date = iso(addDays(startDate, i));
    const done = tasks.filter((t) => t.doneDates.includes(date)).length;
    const full = tasks.length > 0 && done === tasks.length;
    const state: DayState =
      i > daysPassed ? "gelecek" : full ? "tamam" : i === daysPassed ? "bugün" : "kaçtı";
    return { date, state, done };
  });

  const completed = calendar.filter((d) => d.state === "tamam").length;
  const target = successTarget(days);

  // Bugünden hemen önce üst üste kaçan gün sayısı
  let missedInRow = 0;
  for (let i = daysPassed - 1; i >= 0 && calendar[i]?.state === "kaçtı"; i--) missedInRow++;

  let mood: ChallengeMood = "normal";
  if (phase === "bitti") mood = completed >= target ? "başardı" : "bitti";
  else if (phase === "sürüyor") {
    if (calendar[daysPassed].state === "tamam") mood = "tamam";
    else if (missedInRow >= 2) mood = "dönüş";
    else if (missedInRow === 1) mood = "kritik";
  }

  return {
    phase,
    mood,
    calendar,
    completed,
    target,
    dayNumber: phase === "sürüyor" ? daysPassed + 1 : null,
    startsIn: phase === "başlamadı" ? -daysPassed : null,
  };
}

export type ChallengeSummary = ReturnType<typeof summarizeChallenge>;
