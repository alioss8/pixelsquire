import { authenticate } from "@/lib/auth";
import { weeklyHistory } from "@/lib/goals";
import { todayFor } from "@/lib/goals-rules";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const device = await authenticate(request);
  if (!device) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  return Response.json(
    await weeklyHistory(device.userId, device.timezone, todayFor(device.timezone)),
  );
}
