import { authenticate } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatInTimeZone } from "date-fns-tz";
import { awardXp, levelFromXp, XP_PER_CHECKIN } from "@/lib/xp";
import { NextRequest } from "next/server";

function todayFor(timezone: string) {
  const localDateStr = formatInTimeZone(new Date(), timezone, "yyyy-MM-dd");
  return new Date(localDateStr + "T00:00:00Z");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const device = await authenticate(request);
  if (!device) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const today = todayFor(device.timezone);

  const goal = await prisma.goal.findFirst({
    where: { id: id, userId: device.userId },
  });
  if (!goal) {
    return Response.json({ error: "goal not found" }, { status: 404 });
  }

const checkin = await prisma.checkin.upsert({
  where: { goalId_date: { goalId: id, date: today } },
  create: { goalId: id, date: today },
  update: { amount: { increment: 1 } },
});

const created = checkin.amount === 1;          // bugün ilk kez mi?
const earnsXp = checkin.amount <= goal.target;   // ← BOŞLUK 1

let xp = device.user.xp;
if (earnsXp) {
  xp = await awardXp(device.userId, XP_PER_CHECKIN);
}

if (goal.cadence === "ONCE" && checkin.amount === goal.target) {   // ← BOŞLUK 2
  await prisma.goal.update({ where: { id }, data: { archivedAt: new Date() } });
}

  return Response.json(
    { ok: true, checkin, created, xpGained: earnsXp ? XP_PER_CHECKIN : 0, xp, level: levelFromXp(xp) },
    { status: 201 },
  );
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const device = await authenticate(request);
  if (!device) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const today = todayFor(device.timezone);

  const goal = await prisma.goal.findFirst({
    where: { id: id, userId: device.userId },
  });
  if (!goal) {
    return Response.json({ error: "goal not found" }, { status: 404 });
  }

  const existing = await prisma.checkin.findUnique({
  where: { goalId_date: { goalId: id, date: today } },
});
let xp = device.user.xp;
if (!existing) {
  return Response.json({ ok: true, xp, level: levelFromXp(xp) });
}

if (existing.amount === 1) {
  await prisma.checkin.delete({ where: { id: existing.id } });
} else {
  await prisma.checkin.update({
    where: { id: existing.id },
    data: { amount: { decrement: 1 } },          // ← BOŞLUK 1
  });
}

if (existing.amount <= goal.target) {        // ← BOŞLUK 2
  xp = await awardXp(device.userId, -XP_PER_CHECKIN);
}

if (goal.cadence === "ONCE" && goal.archivedAt) {
  await prisma.goal.update({ where: { id }, data: { archivedAt: null } });
}
  return Response.json({ ok: true, xp, level: levelFromXp(xp) });
}
