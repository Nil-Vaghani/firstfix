/**
 * Demo-mode security verification tests.
 *
 * Verifies that when NEXT_PUBLIC_DEMO_MODE and DEMO_MODE are unset or falsy:
 * 1. NextAuth credentials authorize rejects demoRole ("admin", "ops", "installer") with null.
 * 2. NextAuth credentials callback with demoRole parameter cannot authenticate.
 * 3. /api/seed refuses execution with status 403 ("Demo mode is disabled").
 * 4. isDemoMode() returns false and ensureDemoSeed() refuses to run.
 * 5. /api/health refuses to auto-seed even when user table is empty.
 * 6. When DEMO_MODE or NEXT_PUBLIC_DEMO_MODE is "true", demo functionality is enabled.
 */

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

const mockFindFirst = jest.fn();
const mockUserCount = jest.fn();

jest.mock("@/lib/db", () => ({
  prisma: {
    $queryRaw: jest.fn().mockResolvedValue([{ 1: 1 }]),
    user: {
      count: () => mockUserCount(),
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
      findUnique: jest.fn().mockResolvedValue(null),
    },
    job: {
      count: jest.fn().mockResolvedValue(0),
    },
    organization: {
      count: jest.fn().mockResolvedValue(0),
    },
  },
}));

jest.mock("@/lib/login-throttle", () => ({
  checkLoginAllowed: jest.fn().mockReturnValue({ allowed: true }),
}));

jest.mock("@/lib/rate-limit", () => ({
  getClientIpFromHeaders: jest.fn().mockReturnValue("127.0.0.1"),
}));

import { authConfig } from "./auth-config";
import { isDemoMode, ensureDemoSeed } from "./demo-seed";
import { GET as seedHandler } from "@/app/api/seed/route";
import { GET as healthHandler } from "@/app/api/health/route";

describe("Demo-mode security enforcement", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.DEMO_MODE;
    delete process.env.NEXT_PUBLIC_DEMO_MODE;
    mockFindFirst.mockReset();
    mockUserCount.mockReset();
    mockUserCount.mockResolvedValue(0);
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  const getCredentialsProvider = () => {
    const provider = authConfig.providers.find(
      (p) => typeof p === "object" && p !== null && "authorize" in p
    ) as { authorize: (credentials: Record<string, unknown>, req: unknown) => Promise<unknown> } | undefined;
    if (!provider) {
      throw new Error("Credentials provider not found in authConfig");
    }
    return provider;
  };

  describe("When DEMO_MODE is unset (production build & runtime)", () => {
    it("isDemoMode() evaluates to false", () => {
      expect(isDemoMode()).toBe(false);
    });

    it("rejects NextAuth credentials authorize for demoRole 'admin' with null", async () => {
      const provider = getCredentialsProvider();
      const result = await provider.authorize({ demoRole: "admin" }, {} as unknown);
      expect(result).toBeNull();
    });

    it("rejects NextAuth credentials authorize for demoRole 'ops' with null", async () => {
      const provider = getCredentialsProvider();
      const result = await provider.authorize({ demoRole: "ops" }, {} as unknown);
      expect(result).toBeNull();
    });

    it("rejects NextAuth credentials authorize for demoRole 'installer' with null", async () => {
      const provider = getCredentialsProvider();
      const result = await provider.authorize({ demoRole: "installer" }, {} as unknown);
      expect(result).toBeNull();
    });

    it("rejects NextAuth credentials callback with any demoRole parameter", async () => {
      const provider = getCredentialsProvider();
      const mockReq = {
        headers: { "x-forwarded-for": "127.0.0.1" },
      };
      const result = await provider.authorize(
        { demoRole: "ops", csrfToken: "test" },
        mockReq as unknown
      );
      expect(result).toBeNull();
      // Verify prisma.user.findFirst was never even queried for demoRole
      expect(mockFindFirst).not.toHaveBeenCalled();
    });

    it("/api/seed returns 403 Forbidden with 'Demo mode is disabled'", async () => {
      const response = await seedHandler();
      expect(response.status).toBe(403);
      const data = await response.json();
      expect(data).toEqual({
        success: false,
        error: "Demo mode is disabled",
      });
    });

    it("ensureDemoSeed() refuses to run when demo mode is disabled", async () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      await ensureDemoSeed();
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining("Refusing to run demo seed: demo mode is disabled")
      );
      warnSpy.mockRestore();
    });

    it("/api/health refuses to auto-seed even if database user count is 0", async () => {
      mockUserCount.mockResolvedValueOnce(0);
      const response = await healthHandler();
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.status).toBe("healthy");
      // user count in db was 0 and it did NOT run demo seeding
      expect(mockFindFirst).not.toHaveBeenCalled();
    });
  });

  describe("When DEMO_MODE or NEXT_PUBLIC_DEMO_MODE is enabled", () => {
    it("isDemoMode() evaluates to true when NEXT_PUBLIC_DEMO_MODE='true'", () => {
      process.env.NEXT_PUBLIC_DEMO_MODE = "true";
      expect(isDemoMode()).toBe(true);
    });

    it("isDemoMode() evaluates to true when DEMO_MODE='true'", () => {
      process.env.DEMO_MODE = "true";
      expect(isDemoMode()).toBe(true);
    });

    it("allows demo authorization when demo mode is enabled", async () => {
      process.env.NEXT_PUBLIC_DEMO_MODE = "true";
      process.env.DEMO_OPS_EMAIL = "ops@demo.firstfix.app";
      process.env.DEMO_PASSWORD = "DemoPass123!";
      process.env.DEMO_ADMIN_EMAIL = "admin@demo.firstfix.app";
      process.env.DEMO_INSTALLER_EMAIL = "installer@demo.firstfix.app";

      mockFindFirst.mockResolvedValue({
        id: "demo-ops-user",
        email: "ops@demo.firstfix.app",
        name: "Demo Ops",
        role: "OPS",
        status: "ACTIVE",
        organization: { id: "demo-org", slug: "demo" },
      });

      const provider = getCredentialsProvider();
      const result = (await provider.authorize({ demoRole: "ops" }, {} as unknown)) as {
        email?: string;
        role?: string;
      } | null;
      expect(result).not.toBeNull();
      expect(result?.email).toBe("ops@demo.firstfix.app");
      expect(result?.role).toBe("OPS");
    });
  });
});
