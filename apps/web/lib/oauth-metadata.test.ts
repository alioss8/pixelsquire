import { describe, expect, it } from "vitest";
import {
  authorizationServerMetadata,
  desktopClientMetadata,
  isOwnDesktopClientId,
  protectedResourceMetadata,
} from "./oauth-metadata";

const origin = "https://pixelsquire.example";

describe("protectedResourceMetadata", () => {
  it("MCP uç noktasını kaynak, kendimizi yetkilendirme sunucusu olarak gösterir", () => {
    const m = protectedResourceMetadata(origin);
    expect(m.resource).toBe(`${origin}/api/mcp`);
    expect(m.authorization_servers).toEqual([origin]);
  });
});

describe("authorizationServerMetadata", () => {
  const m = authorizationServerMetadata(origin);

  it("issuer, protected resource'taki yetkilendirme sunucusuyla birebir aynı", () => {
    expect(m.issuer).toBe(protectedResourceMetadata(origin).authorization_servers[0]);
  });

  it("sadece PKCE S256 ve CIMD destekler, gizli anahtarlı istemci yok", () => {
    expect(m.code_challenge_methods_supported).toEqual(["S256"]);
    expect(m.client_id_metadata_document_supported).toBe(true);
    expect(m.token_endpoint_auth_methods_supported).toEqual(["none"]);
    expect(m).not.toHaveProperty("registration_endpoint"); // DCR yok
  });
});

describe("desktopClientMetadata", () => {
  it("client_id'yi origin'den üretir, loopback redirect ve public client ister", () => {
    const m = desktopClientMetadata("https://pixelsquire-gamma.vercel.app");
    expect(m.client_id).toBe("https://pixelsquire-gamma.vercel.app/clients/desktop.json");
    expect(m.redirect_uris).toEqual(["http://127.0.0.1/callback"]);
    expect(m.token_endpoint_auth_method).toBe("none");
  });
  it("sadece kendi origin'imizin belgesini kendi istemcimiz sayar", () => {
    expect(isOwnDesktopClientId("http://localhost:3000/clients/desktop.json", "http://localhost:3000")).toBe(true);
    expect(isOwnDesktopClientId("https://evil.com/clients/desktop.json", "http://localhost:3000")).toBe(false);
  });
});
