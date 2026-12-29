import { describe, expect, it } from "vitest";
import { buildWeeklyReviewPrompt, cleanReviewText, formatWeekStart, hashInput, weekStartFor, withoutNotes } from "./weekly-review-rules";

const d = (s: string) => new Date(s + "T00:00:00Z");

describe("weekStartFor", () => {
  it("hafta içi bir günde o haftanın pazartesisini verir", () => {
    expect(formatWeekStart(weekStartFor(d("2026-12-16")))).toBe("2026-12-14"); // çarşamba
  });
  it("pazar günü aynı haftanın pazartesisini verir (pazar parşömeni)", () => {
    expect(formatWeekStart(weekStartFor(d("2026-12-20")))).toBe("2026-12-14");
  });
  it("pazartesi günü kendisini verir", () => {
    expect(formatWeekStart(weekStartFor(d("2026-12-14")))).toBe("2026-12-14");
  });
});

describe("buildWeeklyReviewPrompt", () => {
  it("koç kurallarını ve geçmiş verisini birlikte içerir", () => {
    const p = buildWeeklyReviewPrompt("Su (DAILY): 4/7 gün [%57 → aksıyor]");
    expect(p).toContain("Hedefleri ASLA küçültme");
    expect(p).toContain("Su (DAILY): 4/7 gün [%57 → aksıyor]");
  });
});

describe("cleanReviewText", () => {
  it("kod bloklarını ve boşlukları temizler", () => {
    expect(cleanReviewText("```text\nİyi gidiyorsun.\n```")).toBe("İyi gidiyorsun.");
  });
  it("boş cevabı null yapar", () => {
    expect(cleanReviewText("  ")).toBeNull();
    expect(cleanReviewText(undefined)).toBeNull();
  });
});

describe("withoutNotes", () => {
  it("notları siler, gerisine dokunmaz", () => {
    const history = { from: "a", to: "b", goals: [{ title: "Kitap", notes: [{ date: "x", note: "özel" }] }] };
    const clean = withoutNotes(history);
    expect(JSON.stringify(clean)).not.toContain("özel");
    expect(clean.goals[0].title).toBe("Kitap");
    expect(history.goals[0].notes).toHaveLength(1);
  });
});

describe("hashInput", () => {
  const week = (water: string) => hashInput(buildWeeklyReviewPrompt(`Su: ${water} gün`));
  it("rakam aynıysa yorum tekrar yazılmaz, değiştiyse yazılır", () => {
    expect(week("1/7")).toBe(week("1/7"));
    expect(week("1/7")).not.toBe(week("2/7"));
  });
});

describe("yorum üslubu", () => {
  it("üslup kuralları veriden sonra gelir ve genel kuralların üstündedir", () => {
    const prompt = buildWeeklyReviewPrompt("Su: 1/7 gün");
    expect(prompt.indexOf("## Üslup")).toBeGreaterThan(prompt.indexOf("Su: 1/7 gün"));
    expect(prompt).toContain("çelişirse BUNLAR geçerli");
  });
  it("örnek yorum yarından değil yeni haftadan söz eder", () => {
    const example = buildWeeklyReviewPrompt("Su: 1/7 gün").split("Örnek (SADECE üslup için")[1];
    expect(example).toContain("Yeni haftaya");
    expect(example).not.toMatch(/yarın/i);
  });
});
