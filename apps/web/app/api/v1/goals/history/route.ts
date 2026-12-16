import { authenticateRequest } from "@/lib/auth";
import { weeklyHistory } from "@/lib/goals";
import { todayFor } from "@/lib/goals-rules";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  return Response.json(
    await weeklyHistory(auth.userId, auth.timezone, todayFor(auth.timezone)),
  );
}
