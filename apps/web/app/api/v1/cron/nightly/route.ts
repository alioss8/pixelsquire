import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { formatInTimeZone } from "date-fns-tz";
import { getWebPush } from "@/lib/push";
import { pickMessageByCategory } from "@/lib/messages";
import { calcStreak } from "@/lib/streak";

// Günlük rutin bildirimleri (cihazın yerel saatine göre).
// Cron'un 30 dakikada bir çalışması gerekiyor, yoksa :30'lu slotlar atlanır.
const SLOTS = {
  MORNING: "09:30", // sabah kariyer bloğu
  WORKOUT: "16:30", // antrenman / yürüyüş
  SUMMARY: "21:00", // günlük özet
} as const;

const MORNING_INTROS = [
  "Sabah bloğu başlıyor şövalye. Kılıcını kariyerin için kuşan.",
  "Güneş doğdu, kale seni bekliyor. Kariyer bloğu vakti.",
  "Zihnin en keskin saatleri bunlar. Masaya otur, işe koyul.",
];

const WORKOUT_INTROS = [
  "Kılıçlar çekilsin, antrenman vakti! Off günündeysen yürüyüşe çık.",
  "Zırhı giy şövalye, beden de bir kaledir. Antrenman ya da yürüyüş zamanı.",
  "Talim saati geldi. Bugün antrenman günü değilse en azından yürü.",
];

type Sub = Awaited<ReturnType<typeof prisma.pushSubscription.findMany>>[number] & {
  device: { id: string; userId: string; timezone: string };
};

function randomOf<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

// Yerel saati 30 dakikalık slota yuvarlar: 09:41 → "09:30", 21:05 → "21:00"
function localSlot(now: Date, timezone: string): string {
  const [hour, minute] = formatInTimeZone(now, timezone, "HH:mm").split(":");
  return `${hour}:${Number(minute) < 30 ? "00" : "30"}`;
}

async function sendPush(sub: Sub, title: string, body: string) {
  const webpush = getWebPush();
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      JSON.stringify({ title, body }),
    );
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 410 || statusCode === 404) {
      await prisma.pushSubscription.delete({ where: { id: sub.id } });
    }
    console.error("push failed for", sub.device.id, err);
  }
}

async function sendSummary(sub: Sub, now: Date) {
  const localDateStr = formatInTimeZone(now, sub.device.timezone, "yyyy-MM-dd");
  const todayStart = new Date(localDateStr + "T00:00:00Z");
  const completedToday = await prisma.checkin.count({
    where: {
      date: todayStart,
      goal: { userId: sub.device.userId },
    },
  });

  if (completedToday === 0) {
    const streak = await calcStreak(sub.device.userId);
    if (streak > 0) {
      await sendPush(
        sub,
        "PixelSquire ⚔️",
        `${streak} günlük serin tehlikede kral! Bugün henüz hiç quest tamamlamadın, gece bitmeden bir şey yap yoksa sıfırlanır.`,
      );
    }
    return;
  }

  const quote = await pickMessageByCategory(sub.device.userId, "EVENING");
  const body = `Bugün ${completedToday} quest tamamladın!` + (quote ? `\n\n${quote.text}` : "");
  await sendPush(sub, "PixelSquire ⚔️ Günün özeti", body);
}

async function processSub(sub: Sub, now: Date) {
  const slot = localSlot(now, sub.device.timezone);

  if (slot === SLOTS.SUMMARY) {
    await sendSummary(sub, now);
    return;
  }

  if (slot === SLOTS.MORNING) {
    const quote = await pickMessageByCategory(sub.device.userId, "MORNING");
    const body = randomOf(MORNING_INTROS) + (quote ? `\n\n${quote.text}` : "");
    await sendPush(sub, "PixelSquire ⚔️ Kariyer bloğu", body);
    return;
  }

  if (slot === SLOTS.WORKOUT) {
    const quote = await pickMessageByCategory(sub.device.userId, "WORKOUT");
    const body = randomOf(WORKOUT_INTROS) + (quote ? `\n\n${quote.text}` : "");
    await sendPush(sub, "PixelSquire ⚔️ Talim vakti", body);
  }
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const subs = await prisma.pushSubscription.findMany({
    include: { device: true },
  });

  const now = new Date();

  await Promise.all(subs.map((sub) => processSub(sub, now)));

  return NextResponse.json({ ok: true });
}
