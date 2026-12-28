import { ReminderTime, UpdateGoalInput } from "@pixelsquire/shared";
import { describe, expect, it } from "vitest";
import { needsReminder } from "./goals-rules";
import { localSlot, REMINDER_TIMES, reminderMessage } from "./reminder-rules";

describe("localSlot", () => {
  it("yarım saate yuvarlar, kullanıcının saat dilimini kullanır", () => {
    expect(localSlot(new Date("2026-12-28T18:41:00Z"), "Europe/Istanbul")).toBe("21:30");
    expect(localSlot(new Date("2026-12-28T18:05:00Z"), "Europe/Istanbul")).toBe("21:00");
    expect(localSlot(new Date("2026-12-28T18:05:00Z"), "Europe/London")).toBe("18:00");
  });

  it("gece yarısı 24:00 değil 00:00 olur", () => {
    expect(localSlot(new Date("2026-12-28T21:10:00Z"), "Europe/Istanbul")).toBe("00:00");
  });
});

describe("REMINDER_TIMES", () => {
  it("48 farklı saat verir ve hepsini API kabul eder", () => {
    expect(new Set(REMINDER_TIMES).size).toBe(48);
    expect(REMINDER_TIMES[0]).toBe("06:00");
    expect(REMINDER_TIMES.every((t) => ReminderTime.safeParse(t).success)).toBe(true);
  });

  it("API ara dakikaları ve bozuk saatleri reddeder", () => {
    for (const bad of ["21:15", "24:00", "9:30", "21.30", ""]) expect(ReminderTime.safeParse(bad).success).toBe(false);
  });
});

describe("UpdateGoalInput", () => {
  it("null hatırlatmayı kaldırır, boş istek reddedilir", () => {
    expect(UpdateGoalInput.safeParse({ reminderTime: null }).success).toBe(true);
    expect(UpdateGoalInput.safeParse({}).success).toBe(false);
  });
});

describe("needsReminder", () => {
  it("yapılmış görevi hatırlatmaz", () => {
    expect(needsReminder({ cadence: "DAILY", doneToday: true, periodDone: true })).toBe(false);
  });

  it("günlük hedef yarım kaldıysa hatırlatır (1/3 başvuru)", () => {
    expect(needsReminder({ cadence: "DAILY", doneToday: true, periodDone: false })).toBe(true);
  });

  it("haftalık görevde bugün yapıldıysa susar, yapılmadıysa hatırlatır", () => {
    expect(needsReminder({ cadence: "WEEKLY", doneToday: true, periodDone: false })).toBe(false);
    expect(needsReminder({ cadence: "WEEKLY", doneToday: false, periodDone: false })).toBe(true);
    expect(needsReminder({ cadence: "WEEKLY", doneToday: false, periodDone: true })).toBe(false);
  });
});

describe("reminderMessage", () => {
  it("tek görevin adını başlığa yazar, birden fazlasını toplar", () => {
    expect(reminderMessage(["Kitap oku"]).title).toContain("Kitap oku");
    const many = reminderMessage(["Kitap oku", "Yürüyüş"]);
    expect(many.title).toContain("2 hedef");
    expect(many.body).toBe("Kitap oku\nYürüyüş");
  });
});
