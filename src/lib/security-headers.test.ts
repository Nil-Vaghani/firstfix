/**
 * Security-headers regression test: the Content-Security-Policy value must be
 * a valid single-line HTTP header. A multiline template literal whose interior
 * newlines survive `.trim()` makes Node reject EVERY response with
 * `ERR_INVALID_CHAR` (HTTP 500 on all routes in dev).
 */
import nextConfig from "../../next.config";

async function getHeaderValue(key: string): Promise<string> {
  const routes = await nextConfig.headers!();
  const header = routes[0].headers.find((h) => h.key === key);
  if (!header) throw new Error(`${key} header missing`);
  return header.value;
}

async function getCspValue(): Promise<string> {
  return getHeaderValue("Content-Security-Policy");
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
      "script-src 'self' 'unsafe-inline'",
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

  it("never injects undefined R2 origin or unused Stripe script", async () => {
    const value = await getCspValue();
    expect(value).not.toContain("undefined.r2.cloudflarestorage.com");
    expect(value).not.toContain("https://js.stripe.com");
  });
});

describe("Permissions-Policy header", () => {
  // Deliberate policy: the installer photo-capture UI (getUserMedia) is a
  // core first-party feature, so the same origin keeps camera access while
  // every other origin is denied. A blanket camera=() would silently break
  // photo capture; opening camera beyond self would leak the sensor.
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
