import { resolveCallbackUrl, resolvePostLoginRedirect } from "./safe-redirect";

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

describe("resolvePostLoginRedirect", () => {
  it("routes INSTALLER to /install by default and ignores /ops callbackUrl", () => {
    expect(resolvePostLoginRedirect("INSTALLER", null)).toBe("/install");
    expect(resolvePostLoginRedirect("INSTALLER", "/ops")).toBe("/install");
    expect(resolvePostLoginRedirect("INSTALLER", "/ops/jobs/123")).toBe("/install");
    expect(resolvePostLoginRedirect("INSTALLER", "/install/job-1")).toBe("/install/job-1");
  });

  it("routes OPS and ORG_ADMIN to /ops by default and honors safe /ops or /install callbacks", () => {
    expect(resolvePostLoginRedirect("OPS", null)).toBe("/ops");
    expect(resolvePostLoginRedirect("ORG_ADMIN", null)).toBe("/ops");
    expect(resolvePostLoginRedirect("OPS", "/ops/jobs/123")).toBe("/ops/jobs/123");
    expect(resolvePostLoginRedirect("ORG_ADMIN", "/ops/jobs/123")).toBe("/ops/jobs/123");
    expect(resolvePostLoginRedirect("OPS", "/install")).toBe("/install");
  });

  it("rejects hostile callbackUrl values for every role", () => {
    const hostile = ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)"];
    for (const url of hostile) {
      expect(resolvePostLoginRedirect("INSTALLER", url)).toBe("/install");
      expect(resolvePostLoginRedirect("OPS", url)).toBe("/ops");
      expect(resolvePostLoginRedirect("ORG_ADMIN", url)).toBe("/ops");
    }
  });

  it("returns /login for missing or unknown roles", () => {
    expect(resolvePostLoginRedirect(null, "/ops")).toBe("/login");
    expect(resolvePostLoginRedirect("UNKNOWN", "/ops")).toBe("/login");
  });
});
