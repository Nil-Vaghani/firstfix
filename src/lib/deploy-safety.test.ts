/**
 * Phase 7.3 configuration regression tests — migration reliability and seed
 * wiring (static, no database).
 *
 * Pins the explicit strategy: migrations are NEVER part of the build, the
 * destructive npm scripts run through the db-safety guard first, and the
 * seed itself asserts a safe target before its first delete.
 */
import * as fs from "fs";
import * as path from "path";

const root = path.join(__dirname, "..", "..");

function readRepo(relative: string): string {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

describe("migration strategy is explicit and never automatic in builds", () => {
  const pkg = JSON.parse(readRepo("package.json")) as { scripts: Record<string, string> };

  it("build and postinstall never run migrations or destructive commands", () => {
    for (const script of ["build", "postinstall"]) {
      expect(pkg.scripts[script]).toBeDefined();
      expect(pkg.scripts[script]).not.toMatch(/migrate\s+(deploy|reset|dev)/);
      expect(pkg.scripts[script]).not.toMatch(/db\s+(push|seed|reset)/);
    }
    // The build stays exactly the migration-free chain.
    expect(pkg.scripts.build).toBe("prisma generate && next build");
  });

  it("keeps a controlled manual migration entrypoint", () => {
    expect(pkg.scripts["db:migrate:deploy"]).toBe("prisma migrate deploy");
    expect(pkg.scripts["db:migrate:status"]).toBe("prisma migrate status");
  });

  it("vercel.json defines no build command that could auto-migrate", () => {
    const vercel = JSON.parse(readRepo("vercel.json")) as { buildCommand?: string };
    expect(vercel.buildCommand ?? "").not.toMatch(/migrate/);
  });

  it("DEPLOY.md documents the controlled strategy (no build-time migrate)", () => {
    const deploy = readRepo("DEPLOY.md");
    expect(deploy).toContain("Never auto-migrate in the build");
    expect(deploy).toContain("prisma generate && next build");
    expect(deploy).toContain("SELECT current_database(), inet_server_addr();");
  });
});

describe("destructive workflows run through the safety guard", () => {
  const pkg = JSON.parse(readRepo("package.json")) as { scripts: Record<string, string> };

  it.each(["db:seed", "db:reset", "db:push"])("%s invokes scripts/db-guard.ts first", (script) => {
    expect(pkg.scripts[script]).toMatch(/tsx scripts\/db-guard\.ts/);
  });

  it("the seed asserts a safe target before its first delete", () => {
    const seed = readRepo("prisma/seed.ts");
    expect(seed).toContain("assertSafeDbTarget(process.env");
    const guardAt = seed.indexOf("assertSafeDbTarget(process.env");
    const firstDelete = seed.indexOf("deleteMany()");
    expect(guardAt).toBeGreaterThan(-1);
    expect(firstDelete).toBeGreaterThan(-1);
    expect(guardAt).toBeLessThan(firstDelete);
  });

  it("README marks demo credentials as local-only and forbids prod seeding", () => {
    const readme = readRepo("README.md");
    expect(readme).toMatch(/local development only/i);
    expect(readme).toMatch(/NOT seeded with demo data|never.*production/i);
  });
});
