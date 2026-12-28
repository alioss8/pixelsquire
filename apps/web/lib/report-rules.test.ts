import { describe, expect, it } from "vitest";
import { countOutcomes, dayMarks, isReviewStale, lastFinishedSunday, outcomeOf, scoreText, sortForReport, summaryText } from "./report-rules";

const TZ = "Europe/Istanbul";
const iso = (d: Date) => d.toISOString().slice(0, 10);

describe("lastFinishedSunday", () => {
  it("hafta içinde bir önceki pazarı verir", () => {
    expect(iso(lastFinishedSunday(TZ, new Date("2026-12-28T17:00:00Z")))).toBe("2026-12-27"); // pazartesi
    expect(iso(lastFinishedSunday(TZ, new Date("2027-01-02T17:00:00Z")))).toBe("2026-12-27"); // cumartesi
  });

  it("pazar 21:00'de o hafta kapanır, 20:59'da henüz değil", () => {
    expect(iso(lastFinishedSunday(TZ, new Date("2027-01-03T17:59:00Z")))).toBe("2026-12-27");
    expect(iso(lastFinishedSunday(TZ, new Date("2027-01-03T18:00:00Z")))).toBe("2027-01-03");
  });
});

describe("outcomeOf ve summaryText", () => {
  const goals = [
    { status: "iyi" as const, ratio: 1 },
    { status: "iyi" as const, ratio: 0.86 },
    { status: "aksıyor" as const, ratio: 0.4 },
    { status: "tamam" as const, ratio: null },
    { status: "yeni" as const, ratio: null },
  ];

  it("%100 olmayan iyi hedefi 'tam' saymaz", () => {
    expect(goals.map(outcomeOf)).toEqual(["full", "onTrack", "behind", "full", "waiting"]);
  });

  it("sıfır olan grubu yazmaz", () => {
    expect(summaryText(countOutcomes(goals))).toBe("5 hedef: 2 tam yapıldı, 1 yolunda, 1 aksadı, 1 yeni");
    expect(summaryText(countOutcomes([goals[2]]))).toBe("1 hedef: 1 aksadı");
  });

  it("aksayanı üste alır", () => {
    expect(sortForReport(goals)[0].status).toBe("aksıyor");
  });
});

describe("dayMarks", () => {
  it("yarım, tam, kaçan ve takipten önceki günü ayırır", () => {
    const marks = dayMarks(
      { cadence: "DAILY", target: 3, trackedDays: 4, dayAmounts: { "2026-12-25": 3, "2026-12-26": 1 } },
      "2026-12-27",
    );
    expect(marks.map((m) => m.mark)).toEqual(["untracked", "untracked", "untracked", "missed", "done", "partial", "missed"]);
    expect(marks[0].date).toBe("2026-12-21");
  });

  it("haftalık hedefte boş gün kaçırılmış sayılmaz", () => {
    const marks = dayMarks({ cadence: "WEEKLY", target: 4, trackedDays: 7, dayAmounts: { "2026-12-27": 1 } }, "2026-12-27");
    expect(marks.some((m) => m.mark === "missed" || m.mark === "partial")).toBe(false);
  });
});

describe("scoreText", () => {
  const base = { target: 1, trackedDays: 7, doneCount: 3, doneAmount: 9, weekTotal: 2 };
  it("hedef türüne göre yazar", () => {
    expect(scoreText({ ...base, cadence: "DAILY" })).toBe("3/7 gün");
    expect(scoreText({ ...base, cadence: "DAILY", target: 3 })).toBe("9/21");
    expect(scoreText({ ...base, cadence: "WEEKLY", target: 4 })).toBe("haftada 2/4");
    expect(scoreText({ ...base, cadence: "ONCE", doneAmount: 0 })).toBe("bekliyor");
  });
});

describe("isReviewStale", () => {
  const sunday = new Date("2026-12-27T00:00:00Z");
  it("hafta ortasında yazılmış yorumu bayat sayar", () => {
    expect(isReviewStale(new Date("2026-12-24T15:00:00Z"), sunday, TZ)).toBe(true);
    expect(isReviewStale(new Date("2026-12-27T17:59:00Z"), sunday, TZ)).toBe(true);
  });

  it("pazar 21:00'den sonrakini kullanır", () => {
    expect(isReviewStale(new Date("2026-12-27T18:00:00Z"), sunday, TZ)).toBe(false);
    expect(isReviewStale(new Date("2026-12-28T17:50:00Z"), sunday, TZ)).toBe(false);
  });
});
