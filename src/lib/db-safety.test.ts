/**
 * Phase 7.3 regression tests — production database safety guard.
 *
 * The demo seed wipes every table before inserting publicly documented demo
 * credentials, so `seedTargetVerdict` must fail closed: anything that is not
 * provably local/disposable (or explicitly opted in) is refused, and Vercel
 * production is refused unconditionally.
 *
 * Pure unit tests — no database, no environment mutation.
 */
import { seedTargetVerdict, assertSafeDbTarget, isLocalDatabaseUrl } from "./db-safety";

describe("isLocalDatabaseUrl", () => {
  it("recognizes local targets", () => {
    expect(isLocalDatabaseUrl("postgresql://user:pass@localhost:5432/firstfix")).toBe(true);
    expect(isLocalDatabaseUrl("postgresql://user:pass@127.0.0.1:5432/firstfix")).toBe(true);
    expect(isLocalDatabaseUrl("file:./dev.db")).toBe(true);
    expect(isLocalDatabaseUrl("postgresql://app@mydb.local:5432/x")).toBe(true);
  });

  it("does not mistake hosted branches for local targets", () => {
    expect(
      isLocalDatabaseUrl("postgresql://owner@ep-xyz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require"),
    ).toBe(false);
  });
});

describe("seedTargetVerdict (fail-closed production guard)", () => {
  it("allows local databases without friction (safe local seeding preserved)", () => {
    const verdict = seedTargetVerdict({ DATABASE_URL: "postgresql://user:pass@localhost:5432/firstfix" });
    expect(verdict.allowed).toBe(true);
  });

  it("refuses a missing DATABASE_URL instead of guessing", () => {
    const verdict = seedTargetVerdict({});
    expect(verdict.allowed).toBe(false);
  });

  it("refuses a hosted (Neon-like) URL without explicit opt-in", () => {
    const verdict = seedTargetVerdict({
      DATABASE_URL: "postgresql://owner@ep-xyz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require",
    });
    expect(verdict.allowed).toBe(false);
    expect(verdict.reason).toContain("ALLOW_DEMO_SEED");
  });

  it("allows a disposable Preview branch via explicit ALLOW_DEMO_SEED=true", () => {
    const verdict = seedTargetVerdict({
      DATABASE_URL: "postgresql://owner@ep-preview-xyz.neon.tech/neondb?sslmode=require",
      ALLOW_DEMO_SEED: "true",
      VERCEL_ENV: "preview",
    });
    expect(verdict.allowed).toBe(true);
  });

  it("never allows production (Vercel or NODE_ENV=production), even with the opt-in flag set", () => {
    const vercelProd = seedTargetVerdict({
      DATABASE_URL: "postgresql://owner@ep-prod-xyz.neon.tech/neondb?sslmode=require",
      ALLOW_DEMO_SEED: "true",
      VERCEL_ENV: "production",
    });
    expect(vercelProd.allowed).toBe(false);

    const nodeProd = seedTargetVerdict({
      DATABASE_URL: "postgresql://owner@ep-prod-xyz.neon.tech/neondb?sslmode=require",
      ALLOW_DEMO_SEED: "true",
      NODE_ENV: "production",
    });
    expect(nodeProd.allowed).toBe(false);
  });

  it("never leaks connection details in reasons", () => {
    const url = "postgresql://owner:secret@ep-xyz.neon.tech/neondb?sslmode=require";
    const verdict = seedTargetVerdict({ DATABASE_URL: url });
    expect(verdict.reason).not.toContain("secret");
    expect(verdict.reason).not.toContain("ep-xyz");
  });
});

describe("assertSafeDbTarget", () => {
  it("throws for unsafe targets and passes safe ones through", () => {
    expect(() =>
      assertSafeDbTarget({ DATABASE_URL: "postgresql://owner@ep-xyz.neon.tech/neondb" }, "seed"),
    ).toThrow(/Unsafe "seed" target/);
    expect(() =>
      assertSafeDbTarget({ DATABASE_URL: "postgresql://u:p@localhost:5432/firstfix" }, "seed"),
    ).not.toThrow();
  });

  it("throws when NODE_ENV=production even for localhost with ALLOW_DEMO_SEED=true", () => {
    expect(() =>
      assertSafeDbTarget(
        {
          DATABASE_URL: "postgresql://u:p@localhost:5432/firstfix",
          ALLOW_DEMO_SEED: "true",
          NODE_ENV: "production",
        },
        "seed",
      ),
    ).toThrow(/Unsafe "seed" target/);
  });
});
