import { describe, expect, it } from "vitest";
import { homeView, SUGGESTIONS } from "./home-rules";

describe("homeView", () => {
  it("oturum gelene kadar bekler", () => {
    expect(homeView(null, false)).toBe("loading");
  });

  it("hedefi ve XP'si olmayana tanıtımı gösterir", () => {
    expect(homeView({ activeGoals: 0, xp: 0 }, false)).toBe("welcome");
  });

  it("hedefi olana sohbeti gösterir", () => {
    expect(homeView({ activeGoals: 1, xp: 0 }, false)).toBe("chat");
  });

  it("hedeflerini bitirmiş eski kullanıcıyı yeni sanmaz", () => {
    expect(homeView({ activeGoals: 0, xp: 50 }, false)).toBe("chat");
  });

  it("oturum açılamazsa sayfa boş kalmaz", () => {
    expect(homeView(null, true)).toBe("welcome");
  });
});

describe("SUGGESTIONS", () => {
  it("doğrudan çalışan öneriler hedef eklemez ve işaretlemez", () => {
    const running = SUGGESTIONS.filter((s) => s.kind === "run").map((s) => s.text);
    expect(running.some((t) => /ekle|tamamla|bitir/.test(t))).toBe(false);
  });
});
