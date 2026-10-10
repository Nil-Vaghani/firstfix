/**
 * Security-headers regression test: the Content-Security-Policy value must be
 * a valid single-line HTTP header. A multiline template literal whose interior
 * newlines survive `.trim()` makes Node reject EVERY response with
 * `ERR_INVALID_CHAR` (HTTP 500 on all routes in dev).
 */
import nextConfig from "../../next.config";

async function getCspValue(): Promise<string> {
  const routes = await nextConfig.headers!();
  const csp = routes[0].headers.find((h) => h.key === "Content-Security-Policy");
  if (!csp) throw new Error("CSP header missing");
  return csp.value;
}

describe("Content-Security-Policy header", () => {
  it("contains no CR or LF characters (valid single-line header)", async () => {
    const value = await getCspValue();
    expect(value).not.toMatch(/[\r\n]/);
  });

  it("preserves every directive of the narrow allowlist", async () => {
    const value = await getCspValue();
    for (const directive of [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://js.stripe.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "r2.cloudflarestorage.com",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]) {
      expect(value).toContain(directive);
    }
  });
});
