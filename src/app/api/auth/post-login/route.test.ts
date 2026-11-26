/**
 * @jest-environment node
 */
jest.mock("@/lib/server-auth", () => ({
  getServerSession: jest.fn(),
}));

import { NextRequest } from "next/server";
import { GET } from "./route";
import { getServerSession } from "@/lib/server-auth";

const mockGetServerSession = getServerSession as jest.Mock;

function reqFor(callbackUrl?: string) {
  const url = callbackUrl
    ? `http://localhost:3000/api/auth/post-login?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "http://localhost:3000/api/auth/post-login";
  return new NextRequest(url);
}

describe("GET /api/auth/post-login", () => {
  beforeEach(() => {
    mockGetServerSession.mockReset();
  });

  it("redirects unauthenticated requests to /login", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const res = await GET(reqFor("/ops"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("redirects INSTALLER to /install and ignores /ops or hostile callbacks", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "INSTALLER" } });
    for (const cb of [undefined, "/ops", "//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)"]) {
      const res = await GET(reqFor(cb));
      expect(res.headers.get("location")).toBe("http://localhost:3000/install");
    }
  });

  it("redirects OPS and ORG_ADMIN to /ops and ignores hostile callbacks", async () => {
    for (const role of ["OPS", "ORG_ADMIN"]) {
      mockGetServerSession.mockResolvedValue({ user: { role } });
      const resDefault = await GET(reqFor());
      expect(resDefault.headers.get("location")).toBe("http://localhost:3000/ops");

      for (const cb of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)"]) {
        const resHostile = await GET(reqFor(cb));
        expect(resHostile.headers.get("location")).toBe("http://localhost:3000/ops");
      }
    }
  });
});
