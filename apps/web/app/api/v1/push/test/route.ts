import { authenticateRequest } from "@/lib/auth";
import { DEVICE_REQUIRED_ERROR } from "@/lib/auth-rules";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getWebPush } from "@/lib/push";

export async function POST(request: NextRequest) {
  const authCtx = await authenticateRequest(request);
  if (!authCtx) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  // Push aboneliği cihaza bağlı: OAuth ile (cihazsız) gelen istek burada işlenemez
  if (!authCtx.deviceId) {
    return NextResponse.json(DEVICE_REQUIRED_ERROR, { status: 400 });
  }
  const deviceId = authCtx.deviceId;

  const sub = await prisma.pushSubscription.findUnique({
    where: { deviceId },
  });

  if (!sub) {
    return NextResponse.json({ error: "no subscription" }, { status: 404 });
  }
  try {
    const webpush = getWebPush(); // ← çağır, webpush objesini al
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      JSON.stringify({ title: "PixelSquire", body: "İlk bildirim! ⚔️" }),
    );
  } catch (err) {
    console.error("push failed:", err);
    return NextResponse.json({ error: "push failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 200 });
}
