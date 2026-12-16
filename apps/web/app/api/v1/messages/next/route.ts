import { authenticateRequest } from "@/lib/auth";
import { pickNextMessage } from "@/lib/messages";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const context = url.searchParams.get("context") ?? "periodic";

  const message = await pickNextMessage(auth, context);

  return Response.json(message);
}
