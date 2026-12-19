import { createHash } from "crypto";
import { NextRequest } from "next/server";
import { POST as verifyPost } from "./route";
import { POST as resendPost } from "./resend/route";
import { prisma } from "@/lib/db";
import { sendVerificationEmail } from "@/lib/email";

jest.mock("@/lib/rate-limit", () => ({
  withRateLimit: jest.fn((_name: string, handler: unknown) => handler),
}));

jest.mock("@/lib/audit", () => ({
  logAnonymousAudit: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/lib/email", () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    verificationToken: {
      findUnique: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe("Email verification routes (F-01)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.$transaction as jest.Mock).mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") return arg(prisma);
      return Promise.all(arg as Promise<unknown>[]);
    });
  });

  it("verifies a valid single-use token and activates PENDING_VERIFICATION user", async () => {
    const rawToken = "valid-verify-token";
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");

    (prisma.verificationToken.findUnique as jest.Mock).mockResolvedValue({
      identifier: "verify:alice@example.com",
      token: tokenHash,
      expires: new Date(Date.now() + 3600_000),
    });
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "user-1",
      email: "alice@example.com",
      status: "PENDING_VERIFICATION",
      organizationId: "org-1",
    });
    (prisma.verificationToken.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });
    (prisma.user.update as jest.Mock).mockResolvedValue({
      id: "user-1",
      organizationId: "org-1",
    });

    const res = await verifyPost(
      new NextRequest("http://localhost:3000/api/verify-email", {
        method: "POST",
        body: JSON.stringify({ token: rawToken }),
      }),
    );

    expect(res.status).toBe(200);
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "ACTIVE" }),
      }),
    );
  });

  it("rejects password-reset tokens (identifier without verify: prefix)", async () => {
    (prisma.verificationToken.findUnique as jest.Mock).mockResolvedValue({
      identifier: "alice@example.com",
      token: "hash",
      expires: new Date(Date.now() + 3600_000),
    });

    const res = await verifyPost(
      new NextRequest("http://localhost:3000/api/verify-email", {
        method: "POST",
        body: JSON.stringify({ token: "reset-token" }),
      }),
    );

    expect(res.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("rejects expired or already-used tokens", async () => {
    (prisma.verificationToken.findUnique as jest.Mock).mockResolvedValue({
      identifier: "verify:alice@example.com",
      token: "hash",
      expires: new Date(Date.now() - 1000),
    });

    const expiredRes = await verifyPost(
      new NextRequest("http://localhost:3000/api/verify-email", {
        method: "POST",
        body: JSON.stringify({ token: "expired-token" }),
      }),
    );
    expect(expiredRes.status).toBe(400);
  });

  it("returns normalized 200 on resend for unknown or already active users without sending email", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await resendPost(
      new NextRequest("http://localhost:3000/api/verify-email/resend", {
        method: "POST",
        body: JSON.stringify({ email: "unknown@example.com" }),
      }),
    );

    expect(res.status).toBe(200);
    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("sends verification email on resend for PENDING_VERIFICATION user", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "user-1",
      email: "pending@example.com",
      name: "Pending User",
      status: "PENDING_VERIFICATION",
      organizationId: "org-1",
    });

    const res = await resendPost(
      new NextRequest("http://localhost:3000/api/verify-email/resend", {
        method: "POST",
        body: JSON.stringify({ email: "pending@example.com" }),
      }),
    );

    expect(res.status).toBe(200);
    expect(sendVerificationEmail).toHaveBeenCalledTimes(1);
    expect(prisma.verificationToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ identifier: "verify:pending@example.com" }),
      }),
    );
  });
});
