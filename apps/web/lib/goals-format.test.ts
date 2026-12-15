import { describe, expect, it } from "vitest";
import { describeGoal, progressLine, statusLabel } from "./goals-format";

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
