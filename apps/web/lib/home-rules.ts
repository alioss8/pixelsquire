import type { SessionSummary } from "./session";

export type HomeView = "loading" | "welcome" | "chat";

// Hiç hedefi ve XP'si olmayan kişi yenidir: ona sohbet değil tanıtım gösterilir.
// Hedeflerini bitirip arşivlemiş eski kullanıcı (XP > 0) sohbet ekranını görmeye devam eder.
export function homeView(session: Pick<SessionSummary, "activeGoals" | "xp"> | null, failed: boolean): HomeView {
  if (session) return session.activeGoals === 0 && session.xp === 0 ? "welcome" : "chat";
  return failed ? "welcome" : "loading";
}

export type Suggestion =
  | { kind: "prefill"; label: string; text: string } // metni kutuya yazar, kullanıcı tamamlar
  | { kind: "run"; label: string; text: string } // sadece okuyan/öneren komut, doğrudan çalışır
  | { kind: "link"; label: string; href: string };

// Kural: veri ekleyen ya da değiştiren hiçbir öneri "run" olamaz; tıklayan ne ekleyeceğini kendi yazar.
export const SUGGESTIONS: Suggestion[] = [
  { kind: "prefill", label: "Hedef ekle", text: "yeni hedef ekle: " },
  { kind: "link", label: "Bugünü işaretle", href: "/quests" },
  { kind: "run", label: "Bu hafta nasıl geçti?", text: "bu hafta nasıl geçti" },
  { kind: "run", label: "Bana hedef öner", text: "bana bir quest öner" },
];
