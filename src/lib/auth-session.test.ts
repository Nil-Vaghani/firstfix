/**
 * Auth.js session-strategy regression tests.
 *
 * Root cause of the /ops outage: `session: { strategy: "database" }` combined
 * with the Credentials provider makes every credentials sign-in throw
 * `UnsupportedStrategy` (credentials login requires the JWT strategy), so no
 * authenticated session could ever be established. These tests pin the JWT
 * strategy and the identity-claim callbacks that preserve id/role/org.
 */
import { authConfig } from "./auth-config";
import { validateCredentials } from "./auth";
import { checkLoginAllowed } from "./login-throttle";

// `next-auth` ships ESM that Jest (CommonJS) cannot parse, so the module
// boundaries are mocked — exactly like `reconcile.test.ts` mocks `@/lib/db`.
// Only the pure config object (strategy + callbacks) is under test here.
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

jest.mock("@/lib/db", () => ({
  prisma: {},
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

const demoUser = {
  id: "user-1",
  email: "ops@example.com",
  name: "Ops User",
  role: "OPS",
  organizationId: "org-1",
  organizationSlug: "demo",
};

describe("Auth.js session strategy", () => {
  it("uses the JWT strategy required by the Credentials provider", () => {
    expect(authConfig.session?.strategy).toBe("jwt");
  });

  it("keeps the Credentials provider with account validation intact", () => {
    const providers = (authConfig.providers ?? []) as { id?: string }[];
    expect(providers.length).toBeGreaterThan(0);
    // The provider id for Credentials() defaults to "credentials".
    expect(providers.map((p) => p.id)).toContain("credentials");
  });
});

describe("Credentials authorize chain (validation preserved)", () => {
  const provider = (
    authConfig.providers as {
      id?: string;
      authorize?: (credentials: unknown, req: unknown) => Promise<unknown>;
    }[]
  ).find((p) => p.id === "credentials");
  const mockValidate = validateCredentials as jest.Mock;
  const mockThrottle = checkLoginAllowed as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockThrottle.mockResolvedValue({ allowed: true });
  });

  it("returns the validated user with RBAC/tenancy claims", async () => {
    mockValidate.mockResolvedValue({
      id: "user-1",
      email: "ops@example.com",
      name: "Ops User",
      role: "OPS",
      organizationId: "org-1",
      organizationSlug: "demo",
    });
    const user = (await provider?.authorize?.(
      { email: "ops@example.com", password: "correct" },
      null
    )) as { id: string; role: string; organizationId: string } | null;
    expect(user).toMatchObject({ id: "user-1", role: "OPS", organizationId: "org-1" });
    expect(mockValidate).toHaveBeenCalledWith("ops@example.com", "correct");
  });

  it("returns null for invalid credentials (indistinguishable from throttling)", async () => {
    mockValidate.mockResolvedValue(null);
    await expect(
      provider?.authorize?.({ email: "ops@example.com", password: "wrong" }, null)
    ).resolves.toBeNull();
  });

  it("returns null when throttling denies (fail-closed, no existence leak)", async () => {
    mockThrottle.mockResolvedValue({ allowed: false });
    await expect(
      provider?.authorize?.({ email: "ops@example.com", password: "correct" }, null)
    ).resolves.toBeNull();
    expect(mockValidate).not.toHaveBeenCalled();
  });

  it("returns null when credential fields are missing", async () => {
    await expect(provider?.authorize?.({ email: "", password: "" }, null)).resolves.toBeNull();
  });
});

describe("JWT/session identity claims", () => {
  const jwt = authConfig.callbacks?.jwt;
  const session = authConfig.callbacks?.session;

  it("persists id/role/organization claims into the JWT on sign-in", async () => {
    expect(jwt).toBeDefined();
    const token = await jwt!({
      token: {},
      user: demoUser,
      account: null,
      profile: undefined,
      trigger: "signIn",
      isNewUser: undefined,
      session: undefined,
    } as unknown as Parameters<NonNullable<typeof jwt>>[0]);
    expect(token).toMatchObject({
      id: "user-1",
      role: "OPS",
      organizationId: "org-1",
      organizationSlug: "demo",
    });
    // No sensitive fields travel in the token.
    expect(token).not.toHaveProperty("passwordHash");
    expect(token).not.toHaveProperty("password");
  });

  it("leaves the JWT untouched on later calls without a user", async () => {
    const existing = { id: "user-1", role: "OPS" };
    const token = await jwt!({
      token: existing,
      user: undefined,
      account: null,
      trigger: "update",
    } as unknown as Parameters<NonNullable<typeof jwt>>[0]);
    expect(token).toMatchObject(existing);
  });

  it("copies token claims onto the client session without secrets", async () => {
    expect(session).toBeDefined();
    const sessionArg = { user: { name: "Ops User", email: "ops@example.com" }, expires: "x" };
    const out = await session!({
      session: sessionArg,
      token: {
        id: "user-1",
        role: "OPS",
        organizationId: "org-1",
        organizationSlug: "demo",
      },
    } as unknown as Parameters<NonNullable<typeof session>>[0]);
    expect(out.user).toMatchObject({
      id: "user-1",
      role: "OPS",
      organizationId: "org-1",
      organizationSlug: "demo",
    });
  });
});
