import {
  buildCsrfSetCookie,
  csrfTokensEqual,
  getCookieCsrfToken,
  getSubmittedCsrfToken,
  issueCsrfToken,
  requireCsrf,
  verifyCsrfRequest,
  CSRF_COOKIE_NAME,
} from "./csrf";

function makeRequest(opts: { cookie?: string; token?: string }): Request {
  const headers: Record<string, string> = {};
  if (opts.cookie !== undefined) headers["cookie"] = opts.cookie;
  if (opts.token !== undefined) headers["x-csrf-token"] = opts.token;
  return new Request("https://app.example/api/photos/confirm", { method: "POST", headers });
}

describe("CSRF double-submit protection", () => {
  describe("issueCsrfToken", () => {
    it("issues 64-char hex tokens that are unique", () => {
      const a = issueCsrfToken();
      const b = issueCsrfToken();
      expect(a).toMatch(/^[0-9a-f]{64}$/);
      expect(b).toMatch(/^[0-9a-f]{64}$/);
      expect(a).not.toBe(b);
    });
  });

  describe("buildCsrfSetCookie", () => {
    it("sets a readable strict same-site cookie", () => {
      const header = buildCsrfSetCookie("abc");
      expect(header).toContain(`${CSRF_COOKIE_NAME}=abc`);
      expect(header).toContain("Path=/");
      expect(header).toContain("SameSite=Strict");
      expect(header).toContain("Max-Age=");
      // Readable by design (JS must echo it); never HttpOnly.
      expect(header).not.toContain("HttpOnly");
    });
  });

  describe("csrfTokensEqual", () => {
    it("accepts identical tokens", () => {
      expect(csrfTokensEqual("a".repeat(64), "a".repeat(64))).toBe(true);
    });

    it("rejects mismatched tokens", () => {
      expect(csrfTokensEqual("a".repeat(64), "b".repeat(64))).toBe(false);
    });

    it("rejects missing tokens without throwing", () => {
      expect(csrfTokensEqual(null, "a".repeat(64))).toBe(false);
      expect(csrfTokensEqual("a".repeat(64), null)).toBe(false);
      expect(csrfTokensEqual(null, null)).toBe(false);
    });

    it("rejects different-length tokens", () => {
      expect(csrfTokensEqual("a".repeat(64), "a".repeat(63))).toBe(false);
    });
  });

  describe("verifyCsrfRequest", () => {
    const token = "c".repeat(64);

    it("accepts a valid matching token (legitimate browser flow)", () => {
      const req = makeRequest({ cookie: `${CSRF_COOKIE_NAME}=${token}`, token });
      expect(verifyCsrfRequest(req)).toBe(true);
    });

    it("rejects a missing submitted token", () => {
      const req = makeRequest({ cookie: `${CSRF_COOKIE_NAME}=${token}` });
      expect(verifyCsrfRequest(req)).toBe(false);
    });

    it("rejects a missing cookie (cross-origin attacker has no cookie value)", () => {
      const req = makeRequest({ token });
      expect(verifyCsrfRequest(req)).toBe(false);
    });

    it("rejects a mismatched token", () => {
      const req = makeRequest({ cookie: `${CSRF_COOKIE_NAME}=${token}`, token: "d".repeat(64) });
      expect(verifyCsrfRequest(req)).toBe(false);
    });

    it("rejects a malformed token", () => {
      const req = makeRequest({ cookie: `${CSRF_COOKIE_NAME}=${token}`, token: "not-hex!!" });
      expect(verifyCsrfRequest(req)).toBe(false);
    });

    it("rejects when both are missing", () => {
      expect(verifyCsrfRequest(makeRequest({}))).toBe(false);
    });
  });

  describe("requireCsrf", () => {
    it("returns null for a valid request", () => {
      const token = "e".repeat(64);
      const req = makeRequest({ cookie: `${CSRF_COOKIE_NAME}=${token}`, token });
      expect(requireCsrf(req)).toBeNull();
    });

    it("returns 403 for missing/invalid tokens", async () => {
      const token = "e".repeat(64);
      for (const req of [
        makeRequest({ cookie: `${CSRF_COOKIE_NAME}=${token}` }),
        makeRequest({ token }),
        makeRequest({ cookie: `${CSRF_COOKIE_NAME}=${token}`, token: "f".repeat(64) }),
      ]) {
        const res = requireCsrf(req);
        expect(res).not.toBeNull();
        expect(res!.status).toBe(403);
        const body = (await res!.json()) as { error?: string };
        expect(body.error).toBe("Invalid CSRF token");
      }
    });
  });

  describe("cookie parsing", () => {
    it("finds the token among other cookies", () => {
      const token = "a".repeat(64);
      const req = makeRequest({ cookie: `other=1; ${CSRF_COOKIE_NAME}=${token}; x=2` });
      expect(getCookieCsrfToken(req)).toBe(token);
    });

    it("returns null when the cookie is absent", () => {
      expect(getCookieCsrfToken(makeRequest({ cookie: "other=1" }))).toBeNull();
    });

    it("flags malformed submissions before comparison", () => {
      const req = makeRequest({ token: "short" });
      expect(getSubmittedCsrfToken(req)).toBe("!!malformed!!");
      expect(verifyCsrfRequest(req)).toBe(false);
    });
  });
});
