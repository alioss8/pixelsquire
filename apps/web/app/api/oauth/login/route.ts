// Giriş yapmamış kullanıcıyı Google'a gönderir; girişten sonra izin ekranına döner.
// Mevcut Google akışı bir cihaz token'ı istiyor: tarayıcıda yoksa sessizce oluşturup
// çereze yazıyoruz (token'ı URL'e koymuyoruz, log'larda görünmesin).
// Anonim hesap, Google girişinden sonra mevcut birleştirme mantığıyla Google hesabına katılır.
import { NextRequest, NextResponse } from "next/server";
import { authenticateToken, registerDevice } from "@/lib/auth";
import { isSafeReturnTo } from "@/lib/oauth";

export async function GET(request: NextRequest) {
  const returnTo = request.nextUrl.searchParams.get("return_to");
  if (!isSafeReturnTo(returnTo)) {
    return NextResponse.json({ error: "geçersiz return_to" }, { status: 400 });
  }

  const target = new URL("/api/v1/auth/google", request.url);
  target.searchParams.set("return_to", returnTo);
  const response = NextResponse.redirect(target);

  const existing = request.cookies.get("token")?.value ?? null;
  if (!(await authenticateToken(existing))) {
    const { token } = await registerDevice("PWA", "Europe/Istanbul");
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
  }
  return response;
}
