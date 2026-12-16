// /token'ın veritabanı işleri: kod → grant, refresh → yeni grant (rotation), token doğrulama.
import { prisma } from "./db";
import { ACCESS_TTL_MS, randomToken, REFRESH_TTL_MS, sha256, verifyPkce } from "./oauth";

export type TokenResponse = {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
};

type Fail = { ok: false; error: "invalid_grant" | "invalid_request" };
type Ok = { ok: true; body: TokenResponse };

// Yeni access + refresh çifti üretir; veritabanına sadece hash'leri yazılır
function newPair() {
  const access = randomToken();
  const refresh = randomToken();
  const now = Date.now();
  return {
    tokens: { access, refresh },
    data: {
      accessHash: sha256(access),
      accessExpiresAt: new Date(now + ACCESS_TTL_MS),
      refreshHash: sha256(refresh),
      refreshExpiresAt: new Date(now + REFRESH_TTL_MS),
    },
  };
}

function body(tokens: { access: string; refresh: string }, scope: string): TokenResponse {
  return {
    access_token: tokens.access,
    token_type: "Bearer",
    expires_in: ACCESS_TTL_MS / 1000,
    refresh_token: tokens.refresh,
    scope,
  };
}

export async function exchangeCode(input: {
  code: string;
  codeVerifier: string;
  clientId: string;
  redirectUri: string;
  scope: string;
}): Promise<Ok | Fail> {
  // Her hata aynı cevap: saldırgana neyin yanlış olduğunu söylemiyoruz
  const fail: Fail = { ok: false, error: "invalid_grant" };

  const record = await prisma.oAuthCode.findUnique({ where: { codeHash: sha256(input.code) } });
  if (!record) return fail;
  if (record.usedAt) return fail;
  if (record.expiresAt.getTime() <= Date.now()) return fail;
  if (record.clientId !== input.clientId) return fail;
  if (record.redirectUri !== input.redirectUri) return fail;
  if (!verifyPkce(input.codeVerifier, record.codeChallenge)) return fail;

  // Atomik "kullanıldı" işareti: aynı kod aynı anda iki kez gelirse sadece biri kazanır
  const claimed = await prisma.oAuthCode.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) return fail;

  const { tokens, data } = newPair();
  await prisma.oAuthGrant.create({
    data: { ...data, userId: record.userId, clientId: record.clientId },
  });
  return { ok: true, body: body(tokens, input.scope) };
}

export async function refreshGrant(input: { refreshToken: string; clientId: string; scope: string }): Promise<Ok | Fail> {
  const fail: Fail = { ok: false, error: "invalid_grant" };

  const grant = await prisma.oAuthGrant.findUnique({ where: { refreshHash: sha256(input.refreshToken) } });
  if (!grant) return fail;
  if (grant.clientId !== input.clientId) return fail;
  if (grant.refreshExpiresAt.getTime() <= Date.now()) return fail;

  // Rotation: iki hash de değişir; eski refresh token bir daha işe yaramaz.
  // where'de eski refreshHash'i de arıyoruz: aynı refresh iki kez gelirse sadece biri kazanır.
  const { tokens, data } = newPair();
  const rotated = await prisma.oAuthGrant.updateMany({
    where: { id: grant.id, refreshHash: grant.refreshHash },
    data,
  });
  if (rotated.count !== 1) return fail;

  return { ok: true, body: body(tokens, input.scope) };
}

// MCP isteklerindeki Bearer token: geçerli bir OAuth access token'ı mı?
export async function verifyAccessToken(token: string) {
  const grant = await prisma.oAuthGrant.findUnique({
    where: { accessHash: sha256(token) },
    include: { user: { include: { devices: { take: 1, orderBy: { createdAt: "desc" } } } } },
  });
  if (!grant || grant.accessExpiresAt.getTime() <= Date.now()) return null;

  // lastUsedAt'i her istekte değil, en fazla dakikada bir güncelle (gereksiz yazmayı önler)
  if (!grant.lastUsedAt || Date.now() - grant.lastUsedAt.getTime() > 60_000) {
    await prisma.oAuthGrant.update({ where: { id: grant.id }, data: { lastUsedAt: new Date() } });
  }
  const { devices, ...user } = grant.user;
  return {
    grantId: grant.id,
    clientId: grant.clientId,
    userId: grant.userId,
    user,
    // Saat dilimi kullanıcının son cihazından (yoksa İstanbul)
    timezone: devices[0]?.timezone ?? "Europe/Istanbul",
  };
}
