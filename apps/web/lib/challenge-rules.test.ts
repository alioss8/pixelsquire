import { describe, expect, it } from "vitest";
import { isValidStart, successTarget, summarizeChallenge } from "./challenge-rules";

const d = (s: string) => new Date(s + "T00:00:00Z");
const START = d("2026-12-28");

// done: hangi günlerde (1'den başlar) bütün görevler yapıldı
function run(today: string, done: number[], opts: { days?: number; taskCount?: number } = {}) {
  const dates = done.map((n) => new Date(START.getTime() + (n - 1) * 864e5).toISOString().slice(0, 10));
  const tasks = Array.from({ length: opts.taskCount ?? 3 }, () => ({ doneDates: dates }));
  return summarizeChallenge({ startDate: START, days: opts.days ?? 14, today: d(today), tasks });
}

describe("summarizeChallenge", () => {
  it("başlamadan önce kaç gün kaldığını söyler, hiçbir gün kaçmış sayılmaz", () => {
    const s = run("2026-12-27", []);
    expect(s).toMatchObject({ phase: "başlamadı", startsIn: 1, dayNumber: null, completed: 0 });
    expect(s.calendar.every((x) => x.state === "gelecek")).toBe(true);
  });

  it("ilk gün: 1. gün, bugün henüz kaçmış değil", () => {
    const s = run("2026-12-28", []);
    expect(s).toMatchObject({ phase: "sürüyor", dayNumber: 1, mood: "normal" });
    expect(s.calendar[0].state).toBe("bugün");
  });

  it("yılbaşını doğru geçer", () => {
    const s = run("2027-01-01", [1, 2, 3, 4]);
    expect(s).toMatchObject({ dayNumber: 5, completed: 4 });
    expect(s.calendar[4].date).toBe("2027-01-01");
  });

  it("görevlerin bir kısmı yapıldıysa gün sayılmaz ama kaç tanesi yapıldığı görünür", () => {
    const s = summarizeChallenge({
      startDate: START,
      days: 14,
      today: d("2026-12-29"),
      tasks: [{ doneDates: ["2026-12-28"] }, { doneDates: ["2026-12-28"] }, { doneDates: [] }],
    });
    expect(s.calendar[0]).toMatchObject({ state: "kaçtı", done: 2 });
    expect(s.completed).toBe(0);
  });

  it("dün kaçtıysa bugün kritik; bugün tamamlanınca düzelir", () => {
    expect(run("2026-12-30", [1]).mood).toBe("kritik");
    expect(run("2026-12-30", [1, 3]).mood).toBe("tamam");
  });

  it("iki gün üst üste kaçsa da sayaç sıfırlanmaz", () => {
    expect(run("2026-12-31", [1])).toMatchObject({ mood: "dönüş", completed: 1, phase: "sürüyor" });
  });

  it("son gün hâlâ sürüyor, ertesi gün bitti", () => {
    const eleven = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    expect(run("2027-01-10", eleven)).toMatchObject({ phase: "sürüyor", dayNumber: 14 });
    expect(run("2027-01-11", eleven)).toMatchObject({ phase: "bitti", mood: "başardı", completed: 11 });
    expect(run("2027-01-11", eleven.slice(1)).mood).toBe("bitti");
  });

  it("görevi kalmamış challenge kendiliğinden tamamlanmış sayılmaz", () => {
    expect(run("2026-12-29", [1, 2], { taskCount: 0 }).completed).toBe(0);
  });
});

it("başarı hedefi günlerin %80'i", () => {
  expect([3, 7, 14, 30].map(successTarget)).toEqual([2, 5, 11, 24]);
});

it("geçmişe ya da 30 günden sonraya başlatılamaz", () => {
  const today = d("2026-12-27");
  expect(isValidStart(d("2026-12-26"), today)).toBe(false);
  expect(isValidStart(today, today)).toBe(true);
  expect(isValidStart(d("2027-01-26"), today)).toBe(true);
  expect(isValidStart(d("2027-01-27"), today)).toBe(false);
});
