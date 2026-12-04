/**
 * Phase 7.7 regression tests — password-reset security-event audit.
 *
 * Known-account reset requests and successful confirmations write
 * org-scoped, ids-only audit rows (best-effort, never changing the
 * normalized responses); unknown emails stay unaudited and
 * indistinguishable. Reset tokens and passwords never enter audit history.
 */
jest.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: jest.fn(), update: jest.fn() },
    verificationToken: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    session: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

jest.mock("@/lib/rate-limit", () => ({
  withRateLimit: jest.fn((_name: string, handler: unknown) => handler),
}));

jest.mock("@/lib/csrf", () => ({
  setCsrfCookie: jest.fn(),
}));

jest.mock("@/lib/email", () => ({
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/lib/audit", () => ({
  logAnonymousAudit: jest.fn().mockResolvedValue(undefined),
}));

import { createHash } from "crypto";
import { NextRequest } from "next/server";
import { POST, PUT } from "./route";
import { prisma } from "@/lib/db";
import { logAnonymousAudit } from "@/lib/audit";

const mockLogAnonymousAudit = logAnonymousAudit as jest.Mock;

function request(body: unknown): NextRequest {
  return { json: async () => body, headers: new Headers() } as unknown as NextRequest;
}

const knownUser = {
  id: "user-1",
  email: "user@example.com",
  name: "User",
  organizationId: "org-1",
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe("password-reset request audit", () => {
  it("audits known-account requests with ids only and stores hashed token after clearing previous tokens", async () => {
    (prisma.user.findUnique as unknown as jest.Mock).mockResolvedValue(knownUser);
    (prisma.verificationToken.deleteMany as unknown as jest.Mock).mockResolvedValue({ count: 0 });
    (prisma.verificationToken.create as unknown as jest.Mock).mockResolvedValue({});

    const res = await POST(request({ email: knownUser.email }));
    const data = (await res.json()) as { message?: string };

    expect(res.status).toBe(200);
    expect(data.message).toBe("If the email exists, a reset link has been sent");
    expect(prisma.verificationToken.deleteMany).toHaveBeenCalledWith({
      where: { identifier: knownUser.email },
    });
    const createdToken = (prisma.verificationToken.create as unknown as jest.Mock).mock.calls[0][0]
      .data.token as string;
    expect(createdToken).toMatch(/^[0-9a-f]{64}$/);
    expect(mockLogAnonymousAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-1",
        userId: "user-1",
        action: "PASSWORD_RESET_REQUEST",
        entity: "User",
        entityId: "user-1",
      }),
    );
    const recordedRequest = JSON.stringify(mockLogAnonymousAudit.mock.calls[0][0]);
    expect(recordedRequest).not.toContain("reset-token");
    expect(recordedRequest).not.toContain(knownUser.email);
  });

  it("leaves unknown emails unaudited with the identical message", async () => {
    (prisma.user.findUnique as unknown as jest.Mock).mockResolvedValue(null);

    const res = await POST(request({ email: "nobody@example.com" }));
    const data = (await res.json()) as { message?: string };

    expect(res.status).toBe(200);
    expect(data.message).toBe("If the email exists, a reset link has been sent");
    expect(mockLogAnonymousAudit).not.toHaveBeenCalled();
    expect(prisma.verificationToken.create).not.toHaveBeenCalled();
  });
});

describe("password-reset confirm audit", () => {
  it("audits successful resets without recording the token", async () => {
    const expectedHash = createHash("sha256").update("reset-token").digest("hex");
    (prisma.verificationToken.findUnique as unknown as jest.Mock).mockResolvedValue({
      token: expectedHash,
      identifier: knownUser.email,
      expires: new Date(Date.now() + 60 * 60 * 1000),
    });
    (prisma.user.findUnique as unknown as jest.Mock).mockResolvedValue(knownUser);
    (prisma.user.update as unknown as jest.Mock).mockResolvedValue(knownUser);

    const res = await PUT(request({ token: "reset-token", password: "StrongPass123!" }));

    expect(res.status).toBe(200);
    expect(prisma.verificationToken.findUnique).toHaveBeenCalledWith({
      where: { token: expectedHash },
    });
    expect(mockLogAnonymousAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-1",
        userId: "user-1",
        action: "PASSWORD_RESET_CONFIRM",
      }),
    );
    const recorded = JSON.stringify(mockLogAnonymousAudit.mock.calls[0][0]);
    expect(recorded).not.toContain("reset-token");
    expect(recorded).not.toContain("StrongPass123!");
    expect(recorded).not.toContain(knownUser.email);
  });

  it("audits nothing for invalid tokens", async () => {
    (prisma.verificationToken.findUnique as unknown as jest.Mock).mockResolvedValue(null);

    const res = await PUT(request({ token: "bogus", password: "StrongPass123!" }));

    expect(res.status).toBe(400);
    expect(mockLogAnonymousAudit).not.toHaveBeenCalled();
  });
});
