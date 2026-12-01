import { authenticate } from "@/lib/auth";
import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(request: NextRequest) {
  const device = await authenticate(request);
  if (!device) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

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
      where: { OR: [{ endpoint }, { deviceId: device.id }] },
    }),
    prisma.pushSubscription.create({
      data: { deviceId: device.id, endpoint, p256dh, auth },
    }),
  ]);

  return NextResponse.json({ ok: true }, { status: 200 });
}
