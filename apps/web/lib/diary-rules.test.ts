import { describe, expect, it } from "vitest";
import { canWriteOn, fromDateKey, mergeDiaryTexts, toDateKey, withEntry } from "./diary-rules";

describe("canWriteOn", () => {
  it("bugüne ve geçmişe yazılır, geleceğe yazılmaz", () => {
    expect(canWriteOn("2026-12-29", "2026-12-29")).toBe(true);
    expect(canWriteOn("2026-12-28", "2026-12-29")).toBe(true);
    expect(canWriteOn("2027-01-01", "2026-12-31")).toBe(false);
  });
});

describe("gün anahtarı", () => {
  it("tarihe çevrilip geri gelince aynı kalır", () => {
    expect(toDateKey(fromDateKey("2026-12-29"))).toBe("2026-12-29");
  });
});

describe("mergeDiaryTexts", () => {
  it("iki yazıyı da korur", () => {
    expect(mergeDiaryTexts("sabah", "akşam")).toBe("sabah\n\nakşam");
  });
  it("aynı yazıyı iki kere eklemez", () => {
    expect(mergeDiaryTexts("aynı", "aynı")).toBe("aynı");
  });
});

describe("withEntry", () => {
  const old = [{ date: "2026-12-28", text: "a" }, { date: "2026-12-26", text: "b" }];
  it("yeni günü sırasına koyar", () => {
    expect(withEntry(old, { date: "2026-12-27", text: "c" }).map((e) => e.date)).toEqual(["2026-12-28", "2026-12-27", "2026-12-26"]);
  });
  it("var olan günü günceller", () => {
    const next = withEntry(old, { date: "2026-12-26", text: "yeni" });
    expect(next).toHaveLength(2);
    expect(next[1].text).toBe("yeni");
  });
});
