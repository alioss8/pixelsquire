import { DiaryDate, SaveDiaryInput } from "@pixelsquire/shared";
import { NextRequest } from "next/server";
import { authenticateBrowser } from "@/lib/auth";
import { deleteDiary, listDiary, saveDiary } from "@/lib/diary";
import { canWriteOn, toDateKey } from "@/lib/diary-rules";
import { todayFor } from "@/lib/goals-rules";

const unauthorized = () => Response.json({ error: "unauthorized" }, { status: 401 });
const invalid = () => Response.json({ error: "invalid input" }, { status: 400 });
const NO_STORE = { headers: { "Cache-Control": "private, no-store" } };

// ?before=2026-12-01 → o günden eskiler
export async function GET(request: NextRequest) {
  const device = await authenticateBrowser(request);
  if (!device) return unauthorized();

  const before = DiaryDate.optional().safeParse(request.nextUrl.searchParams.get("before") ?? undefined);
  if (!before.success) return invalid();
  return Response.json({ today: toDateKey(todayFor(device.timezone)), ...(await listDiary(device.userId, before.data)) }, NO_STORE);
}

export async function PUT(request: NextRequest) {
  const device = await authenticateBrowser(request);
  if (!device) return unauthorized();

  const parsed = SaveDiaryInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !canWriteOn(parsed.data.date, toDateKey(todayFor(device.timezone)))) return invalid();
  await saveDiary(device.userId, parsed.data);
  return Response.json(parsed.data, NO_STORE);
}

export async function DELETE(request: NextRequest) {
  const device = await authenticateBrowser(request);
  if (!device) return unauthorized();

  const date = DiaryDate.safeParse(request.nextUrl.searchParams.get("date"));
  if (!date.success) return invalid();
  await deleteDiary(device.userId, date.data);
  return Response.json({ ok: true }, NO_STORE);
}
