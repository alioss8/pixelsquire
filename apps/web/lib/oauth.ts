// OAuth kuralları (saf fonksiyonlar, testli). Veritabanı ve ağ yok.
import { createHash, randomBytes } from "crypto";
import { isOwnDesktopClientId, MCP_SCOPE } from "./oauth-metadata";

export const CODE_TTL_MS = 10 * 60 * 1000; // yetkilendirme kodu: 10 dk
export const ACCESS_TTL_MS = 60 * 60 * 1000; // access token: 1 saat
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // refresh token: 30 gün

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const randomToken = () => randomBytes(32).toString("base64url");

// PKCE S256: base64url(sha256(code_verifier)) === code_challenge
export function verifyPkce(verifier: string, challenge: string) {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  return createHash("sha256").update(verifier).digest("base64url") === challenge;
}

// CIMD adresi güvenli mi? Sunucumuz bu adrese istek atacak (SSRF'ye karşı):
// sadece https, port yok, kullanıcı adı/şifre yok, yol olmalı, localhost ve IP adresi yok.
export function isAllowedClientIdUrl(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.port || u.username || u.password || u.hash) return false;
  if (u.pathname === "/" || u.pathname === "") return false;
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
  if (/^[\d.]+$/.test(host) || host.includes(":") || host.startsWith("[")) return false; // IPv4/IPv6
  return true;
}

export type AuthorizeParams = {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string | null;
  scope: string;
};

// /authorize parametreleri. Hata olursa redirect_uri henüz doğrulanmadığı için
// hatayı kendi sayfamızda gösteriyoruz (doğrulanmamış adrese yönlendirmek açık olur).
// origin: kendi sunucumuzun adresi. Kendi masaüstü istemcimizin client_id'si
// (<origin>/clients/desktop.json) ağdan çekilmediği için SSRF kuralına takılmaz (lokalde http olabilir).
export function parseAuthorizeParams(
  get: (key: string) => string | null,
  origin: string,
): { ok: true; params: AuthorizeParams } | { ok: false; error: string } {
  const clientId = get("client_id");
  const redirectUri = get("redirect_uri");
  const codeChallenge = get("code_challenge");
  if (get("response_type") !== "code") return { ok: false, error: "response_type 'code' olmalı" };
  if (!clientId || !(isAllowedClientIdUrl(clientId) || isOwnDesktopClientId(clientId, origin)))
    return { ok: false, error: "geçersiz client_id" };
  if (!redirectUri) return { ok: false, error: "redirect_uri eksik" };
  if (!codeChallenge || !/^[A-Za-z0-9\-_]{43}$/.test(codeChallenge))
    return { ok: false, error: "geçersiz code_challenge" };
  if (get("code_challenge_method") !== "S256") return { ok: false, error: "sadece PKCE S256 destekleniyor" };
  return {
    ok: true,
    params: { clientId, redirectUri, codeChallenge, state: get("state"), scope: get("scope") || MCP_SCOPE },
  };
}

export type ClientMetadata = { clientName: string; redirectUris: string[] };

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "[::1]"]);

// Kayıtlı redirect ile istekteki redirect eşleşiyor mu?
// Kural: BİREBİR eşleşme. Tek istisna (RFC 8252 §7.3, masaüstü uygulamaları): kayıtlı adres
// portsuz http://127.0.0.1/... veya http://[::1]/... ise istekte SADECE port farklı olabilir.
// "localhost" adı istisnaya girmez (DNS ile başka yere çözülebilir).
export function redirectUriMatches(registered: string, requested: string) {
  if (registered === requested) return true;
  let reg: URL;
  let req: URL;
  try {
    reg = new URL(registered);
    req = new URL(requested);
  } catch {
    return false;
  }
  // Kayıtlı adres portsuz loopback olmalı ve yazıldığı gibi kanonik olmalı
  if (reg.protocol !== "http:" || !LOOPBACK_HOSTS.has(reg.hostname) || reg.port !== "") return false;
  if (reg.href !== registered) return false;
  // İstekteki adres de kanonik olmalı: "/a/../callback", büyük harf host vb. normalleştirme oyunları yok
  if (req.href !== requested || req.port === "") return false;
  // Portu silince kalan her şey (şema, kullanıcı bilgisi, host, yol, sorgu, parça) kayıtlıyla aynı olmalı
  req.port = "";
  return req.href === registered;
}

// CIMD belgesi: client_id alanı çekilen adresle AYNI olmalı (başkasının belgesini
// kopyalayıp kendi adresinde yayınlamayı engeller) ve redirect_uri listede olmalı
// (birebir; loopback'te sadece port farkı serbest, bkz. redirectUriMatches).
export function validateClientMetadata(
  clientIdUrl: string,
  doc: unknown,
  redirectUri: string,
): { ok: true; client: ClientMetadata } | { ok: false; error: string } {
  if (!doc || typeof doc !== "object") return { ok: false, error: "istemci belgesi okunamadı" };
  const d = doc as Record<string, unknown>;
  if (d.client_id !== clientIdUrl) return { ok: false, error: "istemci belgesindeki client_id adresle uyuşmuyor" };
  const uris = Array.isArray(d.redirect_uris) ? d.redirect_uris.filter((x) => typeof x === "string") : [];
  if (!uris.some((u) => redirectUriMatches(u, redirectUri))) return { ok: false, error: "redirect_uri bu istemci için kayıtlı değil" };
  const name = typeof d.client_name === "string" && d.client_name.trim() ? d.client_name.trim().slice(0, 80) : new URL(clientIdUrl).hostname;
  return { ok: true, client: { clientName: name, redirectUris: uris as string[] } };
}

// Girişten sonra dönülecek adres: sadece kendi /oauth/authorize sayfamız (open redirect'e karşı)
export function isSafeReturnTo(path: string | null | undefined): path is string {
  return !!path && path.startsWith("/oauth/authorize?") && !path.startsWith("//") && !path.includes("\\");
}

// Kodu istemciye geri gönderirken: redirect_uri + code + state + iss (RFC 9207)
export function buildRedirect(redirectUri: string, values: Record<string, string | null>) {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(values)) if (v !== null) u.searchParams.set(k, v);
  return u.toString();
}
