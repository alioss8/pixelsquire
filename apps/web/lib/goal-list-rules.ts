// Hedefler sayfasının saf kuralları: kutuya basınca ne olur, hangi hedef altta durur, satırda ne yazar.
import type { Cadence } from "./goals-rules";

export type GoalView = {
  id: string;
  title: string;
  cadence: Cadence;
  target: number;
  streak: number;
  doneToday: boolean;
  periodTotal: number; // bu dönemde yapılan (günlükte bugün, haftalıkta bu hafta)
  periodDone: boolean;
  reminderTime: string | null; // "21:30" ya da null
  challengeId: string | null; // doluysa bu bir challenge görevidir
};

type Progress = Pick<GoalView, "cadence" | "target" | "doneToday" | "periodDone">;

// "Günde 3 başvuru" gibi, aynı gün birden fazla kez işaretlenebilen hedef.
// Haftalıkta kutu "bugün yaptım" demektir; aynı gün iki kez sayılmaz.
export function isCounter(g: Pick<GoalView, "cadence" | "target">): boolean {
  return g.target > 1 && g.cadence !== "WEEKLY";
}

// Bugün için yapılacak bir şey kalmadı mı? Bunlar listenin altına iner.
export function isSettled(g: Progress): boolean {
  return g.periodDone || (g.cadence === "WEEKLY" && g.doneToday);
}

// Sayılı hedefte basmak hep ilerletir, dolunca durur; geri almak ayrı düğmede.
// Diğerlerinde kutu aç-kapa çalışır. Bugün işareti yoksa geri alınacak bir şey de yoktur.
export function tapAction(g: Progress): "checkin" | "undo" | "none" {
  if (isCounter(g)) return g.periodDone ? "none" : "checkin";
  return g.doneToday ? "undo" : "checkin";
}

// Eklenme sırası bozulmadan ayırır. Challenge görevleri kendi sayfasında durur, bu listeye karışmaz.
export function splitGoals<T extends Progress & Pick<GoalView, "challengeId">>(
  goals: T[],
): { open: T[]; settled: T[]; challenge: T[] } {
  const own = goals.filter((g) => !g.challengeId);
  return {
    open: own.filter((g) => !isSettled(g)),
    settled: own.filter(isSettled),
    challenge: goals.filter((g) => g.challengeId),
  };
}

const PERIOD: Record<Cadence, string> = { DAILY: "bugün", WEEKLY: "bu hafta", ONCE: "toplam" };
const CADENCE: Record<Cadence, string> = { DAILY: "Her gün", WEEKLY: "Haftalık", ONCE: "Tek seferlik" };

// "Her gün", "Haftalık · bu hafta 2/4"
export function progressText(g: Pick<GoalView, "cadence" | "target" | "periodTotal">): string {
  return g.target > 1 ? `${CADENCE[g.cadence]} · ${PERIOD[g.cadence]} ${g.periodTotal}/${g.target}` : CADENCE[g.cadence];
}
