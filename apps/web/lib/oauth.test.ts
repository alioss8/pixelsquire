import { createHash } from "crypto";
import { describe, expect, it } from "vitest";
import { desktopClientMetadata } from "./oauth-metadata";
import {
  buildRedirect,
  isAllowedClientIdUrl,
  isSafeReturnTo,
  parseAuthorizeParams,
  redirectUriMatches,
  validateClientMetadata,
  verifyPkce,
} from "./oauth";

const CLIENT = "https://claude.ai/oauth/mcp-client-metadata.json";
const CALLBACK = "https://claude.ai/api/mcp/auth_callback";
const ORIGIN = "https://pixelsquire-gamma.vercel.app";
const verifier = "a".repeat(43);
const challenge = createHash("sha256").update(verifier).digest("base64url");

describe("verifyPkce", () => {
  it("doğru verifier'ı kabul eder, yanlışı reddeder", () => {
    expect(verifyPkce(verifier, challenge)).toBe(true);
    expect(verifyPkce("b".repeat(43), challenge)).toBe(false);
  });
  it("çok kısa verifier'ı reddeder", () => {
    expect(verifyPkce("abc", challenge)).toBe(false);
  });
});

describe("isAllowedClientIdUrl (SSRF koruması)", () => {
  it("https ve yollu adresi kabul eder", () => {
    expect(isAllowedClientIdUrl(CLIENT)).toBe(true);
  });
  it.each([
    "http://claude.ai/x.json",
    "https://localhost/x.json",
    "https://127.0.0.1/x.json",
    "https://10.0.0.5/x.json",
    "https://[::1]/x.json",
    "https://claude.ai",
    "https://claude.ai:8443/x.json",
    "https://user:pass@claude.ai/x.json",
    "bozuk",
  ])("reddeder: %s", (url) => {
    expect(isAllowedClientIdUrl(url)).toBe(false);
  });
});

describe("parseAuthorizeParams", () => {
  const base = {
    response_type: "code",
    client_id: CLIENT,
    redirect_uri: CALLBACK,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "xyz",
  };
  const get = (o: Record<string, string>) => (k: string) => o[k] ?? null;

  it("geçerli isteği ayrıştırır, scope yoksa varsayılanı koyar", () => {
    const r = parseAuthorizeParams(get(base), ORIGIN);
    expect(r.ok && r.params.scope).toBe("goals");
  });
  it("plain PKCE'yi reddeder", () => {
    expect(parseAuthorizeParams(get({ ...base, code_challenge_method: "plain" }), ORIGIN).ok).toBe(false);
  });
  it("PKCE'siz isteği reddeder", () => {
    const { code_challenge: _, ...rest } = base;
    expect(parseAuthorizeParams(get(rest), ORIGIN).ok).toBe(false);
  });
  it("lokalde kendi masaüstü istemcimizi (http) kabul eder", () => {
    const local = "http://localhost:3000";
    const r = parseAuthorizeParams(get({ ...base, client_id: `${local}/clients/desktop.json` }), local);
    expect(r.ok).toBe(true);
  });
  it("başka bir origin'in http client_id'sini yine reddeder (SSRF kuralı gevşemez)", () => {
    const r = parseAuthorizeParams(get({ ...base, client_id: "http://localhost:3000/clients/desktop.json" }), ORIGIN);
    expect(r.ok).toBe(false);
  });
});

describe("redirectUriMatches (loopback port kuralı)", () => {
  const LOOP = "http://127.0.0.1/callback";
  it("loopback'te sadece port farklıysa kabul eder", () => {
    expect(redirectUriMatches(LOOP, "http://127.0.0.1:53123/callback")).toBe(true);
    expect(redirectUriMatches("http://[::1]/callback", "http://[::1]:8080/callback")).toBe(true);
  });
  it("birebir aynıysa kabul eder", () => {
    expect(redirectUriMatches(LOOP, LOOP)).toBe(true);
  });
  it.each([
    ["yol farklı", "http://127.0.0.1:53123/other"],
    ["yol sonuna / eklenmiş", "http://127.0.0.1:53123/callback/"],
    ["yol normalleştirme oyunu", "http://127.0.0.1:53123/x/../callback"],
    ["sorgu eklenmiş", "http://127.0.0.1:53123/callback?x=1"],
    ["parça eklenmiş", "http://127.0.0.1:53123/callback#x"],
    ["localhost adı", "http://localhost:53123/callback"],
    ["https şeması", "https://127.0.0.1:53123/callback"],
    ["başka host", "http://evil.com/callback"],
    ["başka host + port", "http://evil.com:53123/callback"],
    ["kullanıcı bilgisi", "http://u@127.0.0.1:53123/callback"],
    ["başka loopback IP", "http://127.0.0.2:53123/callback"],
    ["bozuk adres", "bozuk"],
  ])("reddeder: %s", (_, uri) => {
    expect(redirectUriMatches(LOOP, uri)).toBe(false);
  });
  it("portlu kayıtlı loopback adresinde port farkına izin vermez", () => {
    expect(redirectUriMatches("http://127.0.0.1:3000/callback", "http://127.0.0.1:4000/callback")).toBe(false);
  });
  it("https ve normal adreslerde port farkına izin vermez", () => {
    expect(redirectUriMatches(CALLBACK, "https://claude.ai:8443/api/mcp/auth_callback")).toBe(false);
  });
  it("localhost kayıtlı olsa bile port farkına izin vermez", () => {
    expect(redirectUriMatches("http://localhost/callback", "http://localhost:5000/callback")).toBe(false);
  });
});

describe("validateClientMetadata", () => {
  const doc = { client_id: CLIENT, client_name: "Claude", redirect_uris: [CALLBACK] };

  it("geçerli belgeyi kabul eder", () => {
    const r = validateClientMetadata(CLIENT, doc, CALLBACK);
    expect(r.ok && r.client.clientName).toBe("Claude");
  });
  it("listede olmayan redirect_uri'yi reddeder (kod evil.com'a gitmesin)", () => {
    expect(validateClientMetadata(CLIENT, doc, "https://evil.com/cb").ok).toBe(false);
  });
  it("benzer ama birebir olmayan redirect_uri'yi de reddeder", () => {
    expect(validateClientMetadata(CLIENT, doc, CALLBACK + "/").ok).toBe(false);
  });
  it("başka adresten kopyalanmış belgeyi reddeder", () => {
    expect(validateClientMetadata("https://evil.com/claude.json", doc, CALLBACK).ok).toBe(false);
  });
  it("masaüstü istemcisi: rastgele portlu loopback redirect'i kabul eder", () => {
    const desktop = desktopClientMetadata(ORIGIN);
    const r = validateClientMetadata(desktop.client_id, desktop, "http://127.0.0.1:49152/callback");
    expect(r.ok && r.client.clientName).toBe("PixelSquire Desktop");
  });
  it("masaüstü istemcisi: localhost ve evil.com redirect'lerini reddeder", () => {
    const desktop = desktopClientMetadata(ORIGIN);
    expect(validateClientMetadata(desktop.client_id, desktop, "http://localhost:49152/callback").ok).toBe(false);
    expect(validateClientMetadata(desktop.client_id, desktop, "http://evil.com/callback").ok).toBe(false);
  });
});

describe("isSafeReturnTo (open redirect koruması)", () => {
  it("sadece kendi izin sayfamıza dönüşe izin verir", () => {
    expect(isSafeReturnTo("/oauth/authorize?client_id=x")).toBe(true);
    expect(isSafeReturnTo("https://evil.com")).toBe(false);
    expect(isSafeReturnTo("//evil.com/oauth/authorize?x")).toBe(false);
    expect(isSafeReturnTo("/quests")).toBe(false);
    expect(isSafeReturnTo(null)).toBe(false);
  });
});

describe("buildRedirect", () => {
  it("var olan parametreleri korur, null olanı eklemez", () => {
    const url = buildRedirect(CALLBACK + "?a=1", { code: "c", state: null });
    expect(url).toBe(CALLBACK + "?a=1&code=c");
  });
});
