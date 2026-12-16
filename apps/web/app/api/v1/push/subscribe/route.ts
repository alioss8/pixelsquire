import { authenticateRequest } from "@/lib/auth";
import { DEVICE_REQUIRED_ERROR } from "@/lib/auth-rules";
import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/lib/db";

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

  const { endpoint, p256dh, auth } = await request.json();

  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json(
      { error: "missing subscription fields" },
      { status: 400 },
    );
  }

  // Aynı tarayıcı aboneliği (endpoint) eski bir cihaz kaydına bağlı kalmış olabilir
  // (ör. hesap birleştirme sonrası yeni cihaz). Endpoint ve deviceId ikisi de unique,
  // bu yüzden önce ikisiyle çakışan kayıtları silip aboneliği bu cihaza yeniden bağlıyoruz.
  await prisma.$transaction([
    prisma.pushSubscription.deleteMany({
      where: { OR: [{ endpoint }, { deviceId }] },
    }),
    prisma.pushSubscription.create({
      data: { deviceId, endpoint, p256dh, auth },
    }),
  ]);

  return NextResponse.json({ ok: true }, { status: 200 });
}
