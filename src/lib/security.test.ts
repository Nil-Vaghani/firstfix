import { hashPassword, validatePasswordStrength } from "./password";
import { gateState, type CheckLike } from "./domain";
import { UnauthorizedError } from "./errors";
import { authConfig } from "./auth-config";
import { getServerOrgId, requireActionInstallerOrAbove } from "./server-auth";
import { auth } from "./auth-config";
import { prisma } from "./db";

// `next-auth` ships ESM that Jest (CommonJS) cannot parse — mock the module
// boundaries and test the pure config object plus the DB-backed session
// helpers, exactly like `auth-session.test.ts` does.
jest.mock("next-auth", () => ({
  __esModule: true,
  default: jest.fn(() => ({
    auth: jest.fn(),
    handlers: {},
    signIn: jest.fn(),
    signOut: jest.fn(),
  })),
}));

jest.mock("@auth/prisma-adapter", () => ({
  PrismaAdapter: jest.fn(() => ({})),
}));

jest.mock("next-auth/providers/credentials", () => ({
  __esModule: true,
  default: jest.fn((opts: Record<string, unknown>) => ({ id: "credentials", ...opts })),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: jest.fn() },
  },
}));

jest.mock("@/lib/auth", () => ({
  validateCredentials: jest.fn(),
}));

jest.mock("@/lib/login-throttle", () => ({
  checkLoginAllowed: jest.fn(),
}));

jest.mock("@/lib/rate-limit", () => ({
  getClientIpFromHeaders: jest.fn(),
}));

const mockAuth = auth as jest.Mock;
const mockUserFind = prisma.user.findUnique as unknown as jest.Mock;

describe("Authentication & Authorization - Unit Logic", () => {
  describe("Password Strength Validation", () => {
    it("should reject password less than 10 characters", () => {
      const result = validatePasswordStrength("Short1!");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must be at least 10 characters long");
    });

    it("should reject password without uppercase", () => {
      const result = validatePasswordStrength("lowercase123!");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must contain at least one uppercase letter");
    });

    it("should reject password without lowercase", () => {
      const result = validatePasswordStrength("UPPERCASE123!");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must contain at least one lowercase letter");
    });

    it("should reject password without number", () => {
      const result = validatePasswordStrength("NoNumbersHere!");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must contain at least one number");
    });

    it("should reject password without special character", () => {
      const result = validatePasswordStrength("NoSpecialChar123");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must contain at least one special character");
    });

    it("should reject password exceeding 128 characters (bcrypt DoS guard)", () => {
      const tooLong = `Aa1!${"x".repeat(125)}`;
      const result = validatePasswordStrength(tooLong);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must be at most 128 characters long");
    });

    it("should accept strong password", () => {
      const result = validatePasswordStrength("StrongPass123!");
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe("Password Hashing", () => {
    it("should hash password and verify correctly", async () => {
      const password = "TestPassword123!";
      const hash = await hashPassword(password);
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(0);
      
      const bcrypt = await import("bcryptjs");
      const isValid = await bcrypt.compare(password, hash);
      expect(isValid).toBe(true);
    });

    it("should produce different hashes for same password", async () => {
      const password = "TestPassword123!";
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);
      expect(hash1).not.toBe(hash2);
    });
  });

  describe("Role Definitions", () => {
    // The documented hierarchy is enforced by the server role gates — an
    // INSTALLER must never pass an ops gate, while every ops-level role does.
    it.each(["OPS", "ORG_ADMIN", "SUPER_ADMIN"])("admits %s through the ops gate", async (role) => {
      mockAuth.mockResolvedValue({ user: { id: "u" }, expires: new Date().toISOString() });
      mockUserFind.mockResolvedValue({
        id: "u",
        email: "u@example.com",
        name: "U",
        role,
        status: "ACTIVE",
        organizationId: "org-1",
        organization: { id: "org-1", slug: "demo" },
      });
      const { requireActionOpsOrAdmin } = await import("./server-auth");
      await expect(requireActionOpsOrAdmin()).resolves.toMatchObject({ user: { role } });
    });

    it.each(["INSTALLER", "VIEWER", "SUBCONTRACTOR_MANAGER"])(
      "rejects %s at the ops gate",
      async (role) => {
        mockAuth.mockResolvedValue({ user: { id: "u" }, expires: new Date().toISOString() });
        mockUserFind.mockResolvedValue({
          id: "u",
          email: "u@example.com",
          name: "U",
          role,
          status: "ACTIVE",
          organizationId: "org-1",
          organization: { id: "org-1", slug: "demo" },
        });
        const { requireActionOpsOrAdmin } = await import("./server-auth");
        await expect(requireActionOpsOrAdmin()).rejects.toThrow("Insufficient permissions");
      },
    );
  });

  describe("Session Constants", () => {
    it("pins the 30-day JWT session max age", () => {
      expect(authConfig.session?.strategy).toBe("jwt");
      expect(authConfig.session?.maxAge).toBe(60 * 60 * 24 * 30);
    });
  });
});

function booleanCheck(overrides: Partial<CheckLike> = {}): CheckLike {
  return {
    id: "check-1",
    label: "Check",
    labelDe: "Prüfpunkt",
    type: "BOOLEAN",
    required: true,
    unit: null,
    expectedMin: null,
    expectedMax: null,
    valueText: "true",
    photoData: null,
    photoId: null,
    photoStatus: null,
    photoViewUrl: null,
    done: true,
    order: 0,
    ...overrides,
  };
}

describe("Verification Gate Logic", () => {
  // The server-side submit gate (see submitJob): submission is possible if
  // and only if every required check passes — the rule that makes the
  // second site visit avoidable.
  it("blocks submission while a required check is incomplete", () => {
    const gate = gateState([booleanCheck(), booleanCheck({ id: "check-2", done: false, valueText: "false" })]);
    expect(gate.canSubmit).toBe(false);
    expect(gate.blocking.map((c) => c.id)).toEqual(["check-2"]);
  });

  it("allows submission once every required check passes", () => {
    const gate = gateState([booleanCheck(), booleanCheck({ id: "check-2" })]);
    expect(gate.canSubmit).toBe(true);
    expect(gate.requiredPassing).toBe(gate.requiredTotal);
  });
});

describe("Multi-Tenancy Principles", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects organization resolution for unauthenticated requests", async () => {
    mockAuth.mockResolvedValue(null);

    await expect(getServerOrgId()).rejects.toBeInstanceOf(UnauthorizedError);
    expect(mockUserFind).not.toHaveBeenCalled();
  });

  it("derives the organization from the database user, never client input", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" }, expires: new Date().toISOString() });
    mockUserFind.mockResolvedValue({
      id: "user-1",
      email: "ops@example.com",
      name: "Ops",
      role: "OPS",
      status: "ACTIVE",
      organizationId: "org-db",
      organization: { id: "org-db", slug: "db-org" },
    });

    await expect(getServerOrgId()).resolves.toBe("org-db");
    expect(mockUserFind).toHaveBeenCalledWith({
      where: { id: "user-1" },
      include: { organization: { select: { id: true, slug: true } } },
    });
  });

  it("rejects installer-level operations for disallowed roles", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-9" }, expires: new Date().toISOString() });
    mockUserFind.mockResolvedValue({
      id: "user-9",
      email: "viewer@example.com",
      name: "Viewer",
      role: "VIEWER",
      status: "ACTIVE",
      organizationId: "org-1",
      organization: { id: "org-1", slug: "demo" },
    });

    await expect(requireActionInstallerOrAbove()).rejects.toThrow("Insufficient permissions");
  });
});