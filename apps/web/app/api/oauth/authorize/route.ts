// İzin ekranının kararı: izin → tek kullanımlık kod üret, istemciye geri dön.
// Her şey (parametreler, istemci belgesi, oturum) burada YENİDEN doğrulanır: form verisine güvenmiyoruz.
import { NextRequest, NextResponse } from "next/server";
import { getPublicOrigin } from "mcp-handler";
import { prisma } from "@/lib/db";
import { buildRedirect, CODE_TTL_MS, randomToken, sha256 } from "@/lib/oauth";
import { resolveAuthorize } from "@/lib/oauth-session";

export async function POST(request: NextRequest) {
  const origin = getPublicOrigin(request);

  // CSRF: form sadece kendi sitemizden gönderilebilir
  if (request.headers.get("origin") !== origin) {
    return NextResponse.json({ error: "geçersiz kaynak" }, { status: 403 });
  }

  const form = await request.formData();
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" && v !== "" ? v : null;
  };

  const ctx = await resolveAuthorize(get, request.cookies.get("token")?.value ?? null, origin);
  if (ctx.kind === "error") return NextResponse.json({ error: ctx.error }, { status: 400 });
  if (ctx.kind === "login") return NextResponse.json({ error: "oturum gerekli" }, { status: 401 });

  const { params } = ctx;
  // 303: tarayıcı POST'u GET'e çevirerek istemcinin adresine gitsin
  if (get("decision") !== "allow") {
    return NextResponse.redirect(
      buildRedirect(params.redirectUri, { error: "access_denied", state: params.state, iss: origin }),
      303,
    );
  }

  const code = randomToken();
  await prisma.oAuthCode.create({
    data: {
      codeHash: sha256(code), // kodun kendisi asla saklanmaz
      userId: ctx.userId,
      clientId: params.clientId,
      redirectUri: params.redirectUri,
      codeChallenge: params.codeChallenge,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });

  return NextResponse.redirect(
    buildRedirect(params.redirectUri, { code, state: params.state, iss: origin }),
    303,
  );
}
