import { resolveCallbackUrl } from "./safe-redirect";

describe("resolveCallbackUrl", () => {
  it("passes through legitimate same-origin paths", () => {
    expect(resolveCallbackUrl("/")).toBe("/");
    expect(resolveCallbackUrl("/install")).toBe("/install");
    expect(resolveCallbackUrl("/install/abc?tab=photos")).toBe("/install/abc?tab=photos");
  });

  it("falls back for missing values", () => {
    expect(resolveCallbackUrl(null)).toBe("/");
    expect(resolveCallbackUrl(undefined)).toBe("/");
    expect(resolveCallbackUrl("")).toBe("/");
  });

  it("rejects absolute and protocol-relative URLs", () => {
    expect(resolveCallbackUrl("https://evil.example/phish")).toBe("/");
    expect(resolveCallbackUrl("http://evil.example/")).toBe("/");
    expect(resolveCallbackUrl("//evil.example/")).toBe("/");
    expect(resolveCallbackUrl("javascript:alert(1)")).toBe("/");
  });

  it("rejects backslash and control-character tricks", () => {
    expect(resolveCallbackUrl("/\\evil.example/")).toBe("/");
    expect(resolveCallbackUrl("/install\n/evil")).toBe("/");
  });

  it("respects a custom fallback", () => {
    expect(resolveCallbackUrl("https://evil.example/", "/login")).toBe("/login");
  });
});
