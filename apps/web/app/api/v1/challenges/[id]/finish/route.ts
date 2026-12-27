import { authenticateRequest } from "@/lib/auth";
import { finishChallenge } from "@/lib/challenges";
import { NextRequest } from "next/server";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateRequest(request);
  if (!auth) return Response.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!(await finishChallenge(auth.userId, id))) {
    return Response.json({ error: "challenge not found" }, { status: 404 });
  }
  return Response.json({ ok: true });
}
