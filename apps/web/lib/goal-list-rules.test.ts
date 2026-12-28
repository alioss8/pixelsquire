import { UpdateGoalInput } from "@pixelsquire/shared";
import { describe, expect, it } from "vitest";
import { isSettled, progressText, splitGoals, tapAction } from "./goal-list-rules";

const daily = { cadence: "DAILY" as const, target: 1, doneToday: false, periodDone: false, challengeId: null };
const threeADay = { ...daily, target: 3 };
const fourAWeek = { ...daily, cadence: "WEEKLY" as const, target: 4 };

describe("tapAction", () => {
  it("günde 3 başvuru: 1/3 iken basmak geri almaz, ilerletir", () => {
    expect(tapAction({ ...threeADay, doneToday: true })).toBe("checkin");
  });

  it("3/3 olunca basmak bir şey yapmaz", () => {
    expect(tapAction({ ...threeADay, doneToday: true, periodDone: true })).toBe("none");
  });

  it("tek işaretli hedef aç-kapa çalışır", () => {
    expect(tapAction(daily)).toBe("checkin");
    expect(tapAction({ ...daily, doneToday: true, periodDone: true })).toBe("undo");
  });

  it("haftalık hedef aynı gün ikinci kez sayılmaz", () => {
    expect(tapAction(fourAWeek)).toBe("checkin");
    expect(tapAction({ ...fourAWeek, doneToday: true })).toBe("undo");
  });
});

describe("splitGoals", () => {
  it("bugün işi biteni ayırır, yarım kalanı üstte tutar", () => {
    const half = { ...threeADay, id: "yarım", doneToday: true };
    const trained = { ...fourAWeek, id: "bugün antrenman yapıldı", doneToday: true };
    const waiting = { ...daily, id: "bekliyor" };
    const { open, settled } = splitGoals([trained, half, waiting]);
    expect(open.map((g) => g.id)).toEqual(["yarım", "bekliyor"]);
    expect(settled.map((g) => g.id)).toEqual(["bugün antrenman yapıldı"]);
    expect(isSettled({ ...fourAWeek, periodDone: true })).toBe(true);
  });

  it("challenge görevi listeye karışmaz, yapılmış olsa da", () => {
    const task = { ...daily, challengeId: "c1" };
    const { open, settled, challenge } = splitGoals([task, { ...task, doneToday: true, periodDone: true }, daily]);
    expect(open).toEqual([daily]);
    expect(settled).toEqual([]);
    expect(challenge).toHaveLength(2);
  });
});

describe("progressText", () => {
  it("sayılı hedefte ilerlemeyi yazar", () => {
    expect(progressText({ cadence: "DAILY", target: 3, periodTotal: 1 })).toBe("Her gün · bugün 1/3");
    expect(progressText({ cadence: "WEEKLY", target: 4, periodTotal: 2 })).toBe("Haftalık · bu hafta 2/4");
    expect(progressText({ cadence: "DAILY", target: 1, periodTotal: 0 })).toBe("Her gün");
  });
});

describe("UpdateGoalInput", () => {
  it("ad değişebilir ama boş olamaz", () => {
    expect(UpdateGoalInput.parse({ title: "  Kitap oku " }).title).toBe("Kitap oku");
    expect(UpdateGoalInput.safeParse({ title: "   " }).success).toBe(false);
  });
});
