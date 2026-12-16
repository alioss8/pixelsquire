import { describe, expect, it } from "vitest";
import { parseCredential } from "./auth-rules";

describe("parseCredential", () => {
  it("noktalı Bearer'ı cihaz token'ı sayar", () => {
    expect(parseCredential("Bearer dev1.secret", null)).toEqual({ kind: "device", token: "dev1.secret" });
  });
  it("noktasız Bearer'ı opak token sayar (API anahtarı / OAuth)", () => {
    expect(parseCredential("Bearer abcDEF_-123", null)).toEqual({ kind: "opaque", token: "abcDEF_-123" });
  });
  it("Bearer varsa çereze bakmaz", () => {
    expect(parseCredential("Bearer abc", "dev1.secret")).toEqual({ kind: "opaque", token: "abc" });
  });
  it("Bearer yoksa çerezi cihaz token'ı olarak kullanır", () => {
    expect(parseCredential(null, "dev1.secret")).toEqual({ kind: "device", token: "dev1.secret" });
  });
  it("boş Bearer'ı ve hiç kimlik bilgisi olmamasını reddeder", () => {
    expect(parseCredential("Bearer   ", "dev1.secret")).toBeNull();
    expect(parseCredential(null, null)).toBeNull();
    expect(parseCredential("Basic abc", null)).toBeNull();
  });
});
