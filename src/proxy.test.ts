import { NextRequest } from "next/server";
import { proxy } from "./proxy";

describe("proxy request-id propagation and route protection", () => {
  it("propagates a valid incoming x-request-id on request and response", () => {
    const req = new NextRequest("http://localhost:3000/api/health", {
      headers: { "x-request-id": "req-abc_123" },
    });
    const res = proxy(req);
    expect(res.headers.get("x-request-id")).toBe("req-abc_123");
  });

  it("mints a fresh UUID when x-request-id is absent or malformed", () => {
    const req = new NextRequest("http://localhost:3000/api/health", {
      headers: { "x-request-id": "bad value with spaces!" },
    });
    const res = proxy(req);
    const id = res.headers.get("x-request-id");
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("redirects unauthenticated /ops requests with x-request-id attached", () => {
    const req = new NextRequest("http://localhost:3000/ops", {
      headers: { "x-request-id": "trace-42" },
    });
    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("x-request-id")).toBe("trace-42");
    expect(res.headers.get("location")).toContain("/login?callbackUrl=%2Fops");
  });

  it("attaches a unique nonce-based Content-Security-Policy header on every response", () => {
    const r1 = proxy(new NextRequest("http://localhost:3000/"));
    const r2 = proxy(new NextRequest("http://localhost:3000/"));
    const csp1 = r1.headers.get("Content-Security-Policy") ?? "";
    const csp2 = r2.headers.get("Content-Security-Policy") ?? "";
    expect(csp1).toContain("'nonce-");
    expect(csp1).toContain("'strict-dynamic'");
    expect(csp1).not.toEqual(csp2);
  });
});
