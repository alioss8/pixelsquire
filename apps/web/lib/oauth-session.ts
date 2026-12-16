// İzin ekranı ve karar route'u için ortak adımlar: parametreler + istemci + oturum.
import { authenticateToken } from "./auth";
import { parseAuthorizeParams, type AuthorizeParams, type ClientMetadata } from "./oauth";
import { loadClient } from "./oauth-client";

export type AuthorizeContext =
  | { kind: "error"; error: string }
  | { kind: "login"; params: AuthorizeParams } // Google ile giriş gerekli
  | { kind: "ready"; params: AuthorizeParams; client: ClientMetadata; userId: string; userName: string | null };

export async function resolveAuthorize(
  get: (key: string) => string | null,
  tokenCookie: string | null,
  origin: string,
): Promise<AuthorizeContext> {
  const parsed = parseAuthorizeParams(get, origin);
  if (!parsed.ok) return { kind: "error", error: parsed.error };

  const client = await loadClient(parsed.params.clientId, parsed.params.redirectUri, origin);
  if (!client.ok) return { kind: "error", error: client.error };

  // OAuth için Google girişi şart: anonim hesap başka tarayıcıda boş bir hesap olurdu
  const device = await authenticateToken(tokenCookie);
  if (!device?.user.googleId) return { kind: "login", params: parsed.params };

  return {
    kind: "ready",
    params: parsed.params,
    client: client.client,
    userId: device.userId,
    userName: device.user.name ?? device.user.email ?? null,
  };
}
