import { describe, expect, it } from "vitest";
import { describeGoal, describeHistory, progressLine, statusLabel } from "./goals-format";

describe("describeGoal", () => {
  it("haftalık hedefte ilerlemeyi 'bu hafta' ile gösterir", () => {
    const line = describeGoal({ id: "g1", title: "Antrenman", cadence: "WEEKLY", target: 4, periodTotal: 2, periodDone: false });
    expect(line).toBe("⬜ Antrenman (haftalık, 2/4 bu hafta) [id: g1]");
  });

  it("hedef dolunca ✅ koyar", () => {
    const line = describeGoal({ id: "g2", title: "Başvuru", cadence: "DAILY", target: 3, periodTotal: 3, periodDone: true, streak: 2 });
    expect(line).toBe("✅ Başvuru (günlük, 3/3 bugün, seri: 2) [id: g2]");
  });
});

describe("progressLine", () => {
  it("haftalıkta takvim haftasına göre yazar", () => {
    expect(
      progressLine({ cadence: "WEEKLY", doneCount: 5, trackedDays: 7, target: 4, doneAmount: 5, weekTotal: 1, daysLeftInWeek: 6 }),
    ).toBe("bu hafta 1/4 (haftada 6 gün kaldı)");
  });

  it("günlük çok birimli hedefte birim oranı ekler", () => {
    expect(progressLine({ cadence: "DAILY", doneCount: 5, trackedDays: 7, target: 3, doneAmount: 7 })).toBe(
      "5/7 gün, 7/21 birim",
    );
  });
});

describe("statusLabel", () => {
  it("oranı yüzdeye çevirip etiketi ekler", () => {
    expect(statusLabel({ ratio: 4 / 7, status: "aksıyor" })).toBe("%57 → aksıyor");
    expect(statusLabel({ ratio: null, status: "yeni" })).toBe("yeni");
  });
});

describe("describeHistory", () => {
  const goal = {
    cadence: "DAILY" as const,
    createdDate: "2026-12-01",
    doneDates: [],
    doneCount: 2,
    trackedDays: 7,
    target: 1,
    doneAmount: 2,
    notes: [],
    weekTotal: 0,
    daysLeftInWeek: 5,
  };

  it("sona seçilen görevlerle Odak bölümü ekler", () => {
    const out = describeHistory({
      from: "2026-12-10",
      to: "2026-12-16",
      goals: [
        { ...goal, title: "Su", ratio: 2 / 7, status: "aksıyor" },
        { ...goal, title: "Yeni görev", ratio: null, status: "yeni" },
      ],
    });
    expect(out.split("## Odak\n")[1]).toBe(
      "İyi gidenler:\n- yok\nAksayanlar:\n- Su: 2/7 gün [%29 → aksıyor], tam hedef: günde 1",
    );
  });
});
