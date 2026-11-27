/**
 * Phase 7.6 regression tests — account lockout (`lockedUntil`) enforcement.
 *
 * A lockout set by repeated failures must hold even with the correct
 * password until it expires; attempts during lockout must not extend it
 * (no permanent-lockout DoS) and must fail uniformly; expiry restores the
 * normal path. Real bcrypt, mocked persistence.
 */
jest.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: jest.fn(), update: jest.fn() },
  },
}));

import { validateCredentials } from "./auth";
import { hashPassword } from "./password";
import { prisma } from "./db";

const mockFindUnique = prisma.user.findUnique as unknown as jest.Mock;
const mockUpdate = prisma.user.update as unknown as jest.Mock;

const PASSWORD = "CorrectPass123!";
let passwordHash = "";

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(() => {
  jest.clearAllMocks();
  mockUpdate.mockResolvedValue({});
});

function activeUser(overrides = {}) {
  return {
    id: "user-1",
    email: "user@example.com",
    name: "User",
    passwordHash,
    role: "INSTALLER",
    status: "ACTIVE",
    organizationId: "org-1",
    organization: { id: "org-1", slug: "demo" },
    failedLoginAttempts: 0,
    lockedUntil: null,
    ...overrides,
  };
}

describe("account lockout enforcement", () => {
  it("rejects the correct password while lockedUntil is in the future", async () => {
    mockFindUnique.mockResolvedValue(activeUser({ lockedUntil: new Date(Date.now() + 10 * 60 * 1000) }));

    await expect(validateCredentials("user@example.com", PASSWORD)).resolves.toBeNull();
  });

  it("does not extend the lockout or touch counters on attempts made while locked", async () => {
    mockFindUnique.mockResolvedValue(activeUser({ lockedUntil: new Date(Date.now() + 10 * 60 * 1000) }));

    await validateCredentials("user@example.com", PASSWORD);
    await validateCredentials("user@example.com", "wrong-password");

    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("restores login after the lockout expires and resets counters", async () => {
    mockFindUnique.mockResolvedValue(
      activeUser({ failedLoginAttempts: 5, lockedUntil: new Date(Date.now() - 1000) }),
    );

    const user = await validateCredentials("user@example.com", PASSWORD);

    expect(user).toMatchObject({ id: "user-1", email: "user@example.com" });
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
  });

  it("re-locks on failures after expiry (sliding protection while attacked)", async () => {
    mockFindUnique
      .mockResolvedValueOnce(activeUser({ failedLoginAttempts: 5, lockedUntil: new Date(Date.now() - 1000) }))
      .mockResolvedValueOnce(activeUser({ failedLoginAttempts: 5, lockedUntil: new Date(Date.now() - 1000) }));

    await expect(validateCredentials("user@example.com", "wrong-password")).resolves.toBeNull();

    const update = mockUpdate.mock.calls[0][0];
    expect(update.where).toEqual({ id: "user-1" });
    expect(update.data.failedLoginAttempts).toBe(6);
    expect(new Date(update.data.lockedUntil).getTime()).toBeGreaterThan(Date.now());
  });

  it("locks the account on the fifth consecutive failure", async () => {
    mockFindUnique
      .mockResolvedValueOnce(activeUser({ failedLoginAttempts: 4, lockedUntil: null }))
      .mockResolvedValueOnce(activeUser({ failedLoginAttempts: 4, lockedUntil: null }));

    await expect(validateCredentials("user@example.com", "wrong-password")).resolves.toBeNull();

    const update = mockUpdate.mock.calls[0][0];
    expect(update.data.failedLoginAttempts).toBe(5);
    expect(new Date(update.data.lockedUntil).getTime()).toBeGreaterThan(Date.now());
  });

  it("increments failedLoginAttempts by exactly +1 per failure and locks on the 5th attempt", async () => {
    let currentAttempts = 0;
    let currentLockedUntil: Date | null = null;

    mockFindUnique.mockImplementation(() =>
      Promise.resolve(
        activeUser({
          failedLoginAttempts: currentAttempts,
          lockedUntil: currentLockedUntil,
        })
      )
    );

    mockUpdate.mockImplementation(({ data }: { data: { failedLoginAttempts?: number; lockedUntil?: Date | null } }) => {
      if (data.failedLoginAttempts !== undefined) {
        currentAttempts = data.failedLoginAttempts;
      }
      if (data.lockedUntil !== undefined) {
        currentLockedUntil = data.lockedUntil;
      }
      return Promise.resolve(
        activeUser({
          failedLoginAttempts: currentAttempts,
          lockedUntil: currentLockedUntil,
        })
      );
    });

    for (let attempt = 1; attempt <= 6; attempt++) {
      const res = await validateCredentials("user@example.com", "wrong-password");
      expect(res).toBeNull();
      if (attempt <= 5) {
        expect(currentAttempts).toBe(attempt);
      } else {
        // 6th attempt while locked does not increment counter
        expect(currentAttempts).toBe(5);
      }
      if (attempt < 5) {
        expect(currentLockedUntil).toBeNull();
      } else {
        expect(currentLockedUntil).not.toBeNull();
        expect(new Date(currentLockedUntil!).getTime()).toBeGreaterThan(Date.now());
      }
    }
  });
});
