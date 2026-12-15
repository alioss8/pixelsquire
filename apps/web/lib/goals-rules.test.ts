import { describe, expect, it } from "vitest";
import { checkinEffects, todayFor, undoEffects } from "./goals-rules";

describe("checkinEffects", () => {
  it("hedefe kadar her birim XP kazandırır", () => {
    expect(checkinEffects({ amountAfter: 1, target: 3, cadence: "DAILY" }).earnsXp).toBe(true);
    expect(checkinEffects({ amountAfter: 3, target: 3, cadence: "DAILY" }).earnsXp).toBe(true);
  });

  it("hedefin üstü XP kazandırmaz", () => {
    expect(checkinEffects({ amountAfter: 4, target: 3, cadence: "DAILY" }).earnsXp).toBe(false);
  });

  it("ONCE görev hedefe tam ulaşınca arşivlenir", () => {
    expect(checkinEffects({ amountAfter: 2, target: 2, cadence: "ONCE" }).archive).toBe(true);
    expect(checkinEffects({ amountAfter: 1, target: 2, cadence: "ONCE" }).archive).toBe(false);
  });

  it("günlük görev asla arşivlenmez", () => {
    expect(checkinEffects({ amountAfter: 1, target: 1, cadence: "DAILY" }).archive).toBe(false);
  });
});

describe("undoEffects", () => {
  const base = { target: 3, cadence: "DAILY" as const, archived: false };

  it("tek birim varsa satırı siler, yoksa azaltır", () => {
    expect(undoEffects({ ...base, amountBefore: 1 }).deleteRow).toBe(true);
    expect(undoEffects({ ...base, amountBefore: 2 }).deleteRow).toBe(false);
  });

  it("XP kuralı check-in'in aynası: hedef içindeki birim XP geri alır", () => {
    expect(undoEffects({ ...base, amountBefore: 3 }).losesXp).toBe(true);
    expect(undoEffects({ ...base, amountBefore: 4 }).losesXp).toBe(false);
  });

  it("arşivlenmiş ONCE görevi geri getirir", () => {
    expect(undoEffects({ amountBefore: 1, target: 1, cadence: "ONCE", archived: true }).unarchive).toBe(true);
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
