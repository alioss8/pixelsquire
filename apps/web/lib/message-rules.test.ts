import { describe, expect, it } from "vitest";
import messages from "../prisma/messages.json";
import { pickFresh, recentLimit } from "./message-rules";

const pool = Array.from({ length: 20 }, (_, i) => ({ id: `m${i}` }));

describe("pickFresh", () => {
  it("20 sözlük havuzda bir söz en erken 15 gösterim sonra döner", () => {
    const shown: string[] = [];
    for (let i = 0; i < 500; i++) shown.unshift(pickFresh(pool, shown)!.id);

    for (let i = 0; i < shown.length; i++) {
      const next = shown.indexOf(shown[i], i + 1);
      if (next !== -1) expect(next - i).toBeGreaterThan(recentLimit(pool.length));
    }
  });

  it("havuzda olmayan eski kayıtlar yer kaplamaz", () => {
    const silinmis = Array.from({ length: 50 }, (_, i) => `silinmis${i}`);
    const secilenler = new Set(
      Array.from({ length: 200 }, () => pickFresh(pool, [...silinmis, "m0"])!.id),
    );
    expect(secilenler.has("m0")).toBe(false);
  });

  it("tek sözlük havuzda da söz verir, boş havuzda null", () => {
    expect(pickFresh([{ id: "a" }], ["a"])?.id).toBe("a");
    expect(pickFresh([], [])).toBeNull();
  });
});

describe("messages.json", () => {
  const all = Object.values(messages).flat();

  it("aynı söz iki kez yazılmamış", () => {
    expect(new Set(all).size).toBe(all.length);
  });

  it("her türde en az 16 söz var ve her söz birine ait", () => {
    for (const texts of Object.values(messages)) expect(texts.length).toBeGreaterThanOrEqual(16);
    for (const text of all) expect(text).toMatch(/“.+” — .+/);
  });
});
