import { describe, expect, it } from "vitest";
import { checkinEffects, daysLeftInWeek, evaluateGoal, mergeNote, periodStart, pickFocus, todayFor, undoEffects } from "./goals-rules";

describe("checkinEffects", () => {
  it("hedefe kadar her birim XP kazandırır", () => {
    expect(checkinEffects({ totalAfter: 1, target: 3, cadence: "DAILY" }).earnsXp).toBe(true);
    expect(checkinEffects({ totalAfter: 3, target: 3, cadence: "DAILY" }).earnsXp).toBe(true);
  });

  it("hedefin üstü XP kazandırmaz", () => {
    expect(checkinEffects({ totalAfter: 4, target: 3, cadence: "DAILY" }).earnsXp).toBe(false);
  });

  it("haftalık hedefte de aynı kural: haftada 3 → 4. antrenman XP vermez", () => {
    expect(checkinEffects({ totalAfter: 3, target: 3, cadence: "WEEKLY" }).earnsXp).toBe(true);
    expect(checkinEffects({ totalAfter: 4, target: 3, cadence: "WEEKLY" }).earnsXp).toBe(false);
  });

  it("ONCE görev hedefe tam ulaşınca arşivlenir", () => {
    expect(checkinEffects({ totalAfter: 2, target: 2, cadence: "ONCE" }).archive).toBe(true);
    expect(checkinEffects({ totalAfter: 1, target: 2, cadence: "ONCE" }).archive).toBe(false);
  });

  it("günlük ve haftalık görev asla arşivlenmez", () => {
    expect(checkinEffects({ totalAfter: 1, target: 1, cadence: "DAILY" }).archive).toBe(false);
    expect(checkinEffects({ totalAfter: 3, target: 3, cadence: "WEEKLY" }).archive).toBe(false);
  });
});

describe("undoEffects", () => {
  const base = { target: 3, cadence: "DAILY" as const, archived: false };

  it("tek birim varsa satırı siler, yoksa azaltır", () => {
    expect(undoEffects({ ...base, dayAmountBefore: 1, totalBefore: 1 }).deleteRow).toBe(true);
    expect(undoEffects({ ...base, dayAmountBefore: 2, totalBefore: 2 }).deleteRow).toBe(false);
  });

  it("XP kuralı check-in'in aynası: hedef içindeki birim XP geri alır", () => {
    expect(undoEffects({ ...base, dayAmountBefore: 3, totalBefore: 3 }).losesXp).toBe(true);
    expect(undoEffects({ ...base, dayAmountBefore: 4, totalBefore: 4 }).losesXp).toBe(false);
  });

  it("haftalıkta satır kararı günden, XP kararı hafta toplamından gelir", () => {
    const r = undoEffects({ target: 3, cadence: "WEEKLY", archived: false, dayAmountBefore: 1, totalBefore: 4 });
    expect(r.deleteRow).toBe(true);
    expect(r.losesXp).toBe(false);
  });

  it("arşivlenmiş ONCE görevi geri getirir", () => {
    expect(
      undoEffects({ dayAmountBefore: 1, totalBefore: 1, target: 1, cadence: "ONCE", archived: true }).unarchive,
    ).toBe(true);
  });
});

describe("periodStart", () => {
  it("DAILY dönemi bugündür", () => {
    const today = new Date("2026-12-16T00:00:00Z");
    expect(periodStart("DAILY", today)?.toISOString()).toBe("2026-12-16T00:00:00.000Z");
  });

  it("WEEKLY dönemi o haftanın pazartesisidir", () => {
    // 16 Aralık 2026 çarşamba → pazartesi 14 Aralık
    expect(periodStart("WEEKLY", new Date("2026-12-16T00:00:00Z"))?.toISOString()).toBe("2026-12-14T00:00:00.000Z");
    // Pazartesi kendisi
    expect(periodStart("WEEKLY", new Date("2026-12-14T00:00:00Z"))?.toISOString()).toBe("2026-12-14T00:00:00.000Z");
    // Pazar → önceki pazartesi (haftanın son günü)
    expect(periodStart("WEEKLY", new Date("2026-12-20T00:00:00Z"))?.toISOString()).toBe("2026-12-14T00:00:00.000Z");
  });

  it("ONCE için başlangıç yok (tüm zamanlar)", () => {
    expect(periodStart("ONCE", new Date("2026-12-16T00:00:00Z"))).toBeNull();
  });
});

describe("mergeNote", () => {
  it("not yoksa mevcut kalır, varsa alt alta eklenir", () => {
    expect(mergeNote("eski", undefined)).toBe("eski");
    expect(mergeNote(null, "yeni")).toBe("yeni");
    expect(mergeNote("30 şınav", "20 dips")).toBe("30 şınav\n20 dips");
  });
});

describe("todayFor", () => {
  it("kullanıcının saat dilimine göre günü bulur", () => {
    // UTC'de 15 Aralık 22:30 → İstanbul'da (UTC+3) 16 Aralık 01:30
    const now = new Date("2026-12-15T22:30:00Z");
    expect(todayFor("Europe/Istanbul", now).toISOString()).toBe("2026-12-16T00:00:00.000Z");
    expect(todayFor("UTC", now).toISOString()).toBe("2026-12-15T00:00:00.000Z");
  });
});

describe("evaluateGoal", () => {
  const daily = { cadence: "DAILY" as const, target: 1, weekTotal: 0, daysLeftInWeek: 6 };

  it("%70 eşiği: 4/7 aksıyor, 5/7 iyi", () => {
    expect(evaluateGoal({ ...daily, doneCount: 4, doneAmount: 4, trackedDays: 7 })).toEqual({ ratio: 4 / 7, status: "aksıyor" });
    expect(evaluateGoal({ ...daily, doneCount: 5, doneAmount: 5, trackedDays: 7 }).status).toBe("iyi");
  });

  it("çok birimli günlük hedefte birim oranına bakar: 7/21 aksıyor", () => {
    const r = evaluateGoal({ ...daily, target: 3, doneCount: 5, doneAmount: 7, trackedDays: 7 });
    expect(r.ratio).toBeCloseTo(1 / 3);
    expect(r.status).toBe("aksıyor");
  });

  it("bugün eklenmiş, yapılmamış görev 'yeni' sayılır", () => {
    expect(evaluateGoal({ ...daily, doneCount: 0, doneAmount: 0, trackedDays: 1 }).status).toBe("yeni");
  });

  it("haftalık: kalan birim kalan güne sığıyorsa yetişir, sığmıyorsa aksıyor", () => {
    const weekly = { cadence: "WEEKLY" as const, target: 4, doneCount: 5, doneAmount: 5, trackedDays: 7 };
    expect(evaluateGoal({ ...weekly, weekTotal: 1, daysLeftInWeek: 6 }).status).toBe("yetişir");
    expect(evaluateGoal({ ...weekly, weekTotal: 1, daysLeftInWeek: 2 }).status).toBe("aksıyor");
    expect(evaluateGoal({ ...weekly, weekTotal: 4, daysLeftInWeek: 2 }).status).toBe("tamam");
  });

  it("tek seferlik görevde oran yok", () => {
    const once = { cadence: "ONCE" as const, target: 1, doneCount: 0, trackedDays: 3, weekTotal: 0, daysLeftInWeek: 6 };
    expect(evaluateGoal({ ...once, doneAmount: 0 })).toEqual({ ratio: null, status: "bekliyor" });
    expect(evaluateGoal({ ...once, doneAmount: 1 }).status).toBe("tamam");
  });
});

describe("daysLeftInWeek", () => {
  it("pazartesi 7, pazar 1 (bugün dahil)", () => {
    expect(daysLeftInWeek(new Date("2026-12-14T00:00:00Z"))).toBe(7);
    expect(daysLeftInWeek(new Date("2026-12-15T00:00:00Z"))).toBe(6);
    expect(daysLeftInWeek(new Date("2026-12-20T00:00:00Z"))).toBe(1);
  });
});

describe("pickFocus", () => {
  const g = (title: string, status: string, ratio: number | null) => ({ title, status, ratio });
  const titles = (list: { title: string }[]) => list.map((x) => x.title);

  it("iyi gidenleri oranı yüksekten, aksayanları oranı düşükten en fazla 3'er seçer", () => {
    const r = pickFocus({
      goals: [
        g("A", "iyi", 0.75),
        g("B", "iyi", 1),
        g("C", "aksıyor", 0.5),
        g("D", "iyi", 0.86),
        g("E", "aksıyor", 0.1),
        g("F", "iyi", 0.71),
        g("G", "aksıyor", 0.3),
        g("H", "aksıyor", 0.6),
      ],
    });
    expect(titles(r.good)).toEqual(["B", "D", "A"]);
    expect(titles(r.lagging)).toEqual(["E", "G", "C"]);
  });

  it("eşit oranlarda liste sırasını korur", () => {
    const r = pickFocus({
      goals: [g("A", "aksıyor", 0.5), g("B", "iyi", 0.8), g("C", "aksıyor", 0.5), g("D", "iyi", 0.8)],
    });
    expect(titles(r.good)).toEqual(["B", "D"]);
    expect(titles(r.lagging)).toEqual(["A", "C"]);
  });

  it("aksayan yoksa boş döner; yeni, yetişir ve bekliyor aksayan sayılmaz", () => {
    const r = pickFocus({
      goals: [g("A", "yeni", null), g("B", "yetişir", 0.1), g("C", "bekliyor", null), g("D", "iyi", 0.9)],
    });
    expect(r.lagging).toEqual([]);
    expect(titles(r.good)).toEqual(["D"]);
  });

  it("3'ten az görev varsa olanı verir; tek seferlik 'tamam' %100 sayılır", () => {
    const r = pickFocus({ goals: [g("A", "iyi", 0.9), g("B", "tamam", null)] });
    expect(titles(r.good)).toEqual(["B", "A"]);
    expect(pickFocus({ goals: [] })).toEqual({ good: [], lagging: [] });
  });
});
