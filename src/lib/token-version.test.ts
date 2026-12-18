import { NextRequest } from "next/server";

jest.mock("next-auth", () => ({
  __esModule: true,
  default: jest.fn(() => ({})),
}));

jest.mock("@auth/prisma-adapter", () => ({
  PrismaAdapter: jest.fn(() => ({})),
}));

jest.mock("next-auth/providers/credentials", () => ({
  __esModule: true,
  default: jest.fn((opts: Record<string, unknown>) => ({ id: "credentials", ...opts })),
}));

jest.mock("@/lib/rate-limit", () => ({
  withRateLimit: jest.fn((_name: string, handler: unknown) => handler),
  getClientIpFromHeaders: jest.fn(),
}));

jest.mock("@/lib/audit", () => ({
  logAnonymousAudit: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    verificationToken: {
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
    session: {
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

import { authConfig } from "./auth-config";
import * as authConfigMod from "./auth-config";
import { getServerSession } from "./server-auth";
import { prisma } from "./db";
import { PUT as confirmReset } from "@/app/api/password-reset/route";
import { createHash } from "crypto";

describe("JWT tokenVersion revocation (F-05)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("embeds tokenVersion into JWT and session callbacks", async () => {
    const jwtCb = authConfig.callbacks!.jwt!;
    const sessionCb = authConfig.callbacks!.session!;

    const token = await jwtCb({
      token: {},
      user: {
        id: "u1",
        email: "a@b.com",
        name: "A",
        role: "OPS",
        organizationId: "org1",
        organizationSlug: "org1",
        tokenVersion: 3,
      } as never,
      account: null,
    });
    expect(token).not.toBeNull();
    if (!token) {
      throw new Error("Expected JWT callback to return a token");
    }
    expect(token.tokenVersion).toBe(3);

    const session = await sessionCb({
      session: {
        user: {} as never,
        expires: new Date("2030-01-01") as Date & string,
        sessionToken: "t1",
        userId: "u1",
      },
      token,
      user: {} as never,
      newSession: undefined,
      trigger: "update",
    });
    expect(session.user?.tokenVersion).toBe(3);
  });

  it("rejects stale JWT when tokenVersion mismatches DB user.tokenVersion", async () => {
    (authConfigMod as unknown as { auth: jest.Mock }).auth = jest.fn().mockResolvedValue({
      user: { id: "u1", tokenVersion: 1 },
      expires: "2030-01-01",
    });
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      name: "A",
      role: "OPS",
      status: "ACTIVE",
      organizationId: "org1",
      tokenVersion: 2,
      organization: { id: "org1", slug: "org1" },
    });

    const stale = await getServerSession();
    expect(stale).toBeNull();
  });

  it("increments tokenVersion on password reset confirmation", async () => {
    const rawToken = "reset-tok-123";
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");

    (prisma.verificationToken.findUnique as jest.Mock).mockResolvedValue({
      identifier: "a@b.com",
      token: tokenHash,
      expires: new Date(Date.now() + 3600_000),
    });
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      organizationId: "org1",
    });
    (prisma.$transaction as jest.Mock).mockResolvedValue([]);

    const res = await confirmReset(
      new NextRequest("http://localhost:3000/api/password-reset", {
        method: "PUT",
        body: JSON.stringify({ token: rawToken, password: "NewStrongPassword1!" }),
      }),
    );

    expect(res.status).toBe(200);
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tokenVersion: { increment: 1 },
        }),
      }),
    );
  });
});
