/**
 * Security-headers regression test: the Content-Security-Policy value must be
 * a valid single-line HTTP header with a per-request nonce and no 'unsafe-inline'
 * in script-src.
 */
import nextConfig from "../../next.config";
import { buildCspHeader } from "../proxy";

async function getHeaderValue(key: string): Promise<string> {
  const routes = await nextConfig.headers!();
  const header = routes[0].headers.find((h) => h.key === key);
  if (!header) throw new Error(`${key} header missing`);
  return header.value;
}

describe("Content-Security-Policy header (proxy nonce)", () => {
  it("contains no CR or LF characters (valid single-line header)", () => {
    const value = buildCspHeader("dGVzdC1ub25jZQ==");
    expect(value).not.toMatch(/[\r\n]/);
  });

  it("enforces nonce-based script-src without 'unsafe-inline'", () => {
    const value = buildCspHeader("dGVzdC1ub25jZQ==", { NODE_ENV: "production" });
    expect(value).toContain("script-src 'self' 'nonce-dGVzdC1ub25jZQ==' 'strict-dynamic'");
    expect(value).not.toContain("script-src 'self' 'unsafe-inline'");
    for (const directive of [
      "default-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]) {
      expect(value).toContain(directive);
    }
  });

  it("never injects undefined R2 origin or unused Stripe script", () => {
    const value = buildCspHeader("dGVzdC1ub25jZQ==");
    expect(value).not.toContain("undefined.r2.cloudflarestorage.com");
    expect(value).not.toContain("https://js.stripe.com");
  });
});

describe("Permissions-Policy & static security headers", () => {
  it("allows camera for self only and disables the other sensors", async () => {
    const value = await getHeaderValue("Permissions-Policy");
    expect(value).toContain("camera=(self)");
    expect(value).not.toContain("camera=()");
    for (const disabled of ["microphone=()", "geolocation=()", "payment=()"]) {
      expect(value).toContain(disabled);
    }
  });

  it("keeps clickjacking and transport protections intact", async () => {
    expect(await getHeaderValue("X-Frame-Options")).toBe("DENY");
    expect(await getHeaderValue("X-Content-Type-Options")).toBe("nosniff");
    expect(await getHeaderValue("Strict-Transport-Security")).toContain("max-age=31536000");
  });
});
