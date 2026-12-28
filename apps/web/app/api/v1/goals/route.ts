import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CreateGoalInput } from "@pixelsquire/shared";
import { listGoals } from "@/lib/goals";
import { todayFor } from "@/lib/goals-rules";
import { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    raw = {};
  }

  const parsed = CreateGoalInput.safeParse(raw);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { title, cadence, target, reminderTime } = parsed.data;

  const goal = await prisma.goal.create({
    data: {
      title: title,
      cadence: cadence,
      ...(target ? { target } : {}),
      ...(reminderTime ? { reminderTime } : {}),
      userId: auth.userId,
    },
  });

  return Response.json(goal, { status: 201 });
}

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return Response.json({ error: "unauthorized" }, { status: 401 });

  return Response.json(await listGoals(auth.userId, todayFor(auth.timezone)), { status: 200 });
}
