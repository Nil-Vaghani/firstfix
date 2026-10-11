/**
 * Seed assignment regression test (static — no database).
 *
 * The installer app matches open jobs via `installerName === authenticated
 * user.name`, so the OPEN ASSIGNED demo jobs must carry the demo installer's
 * name. A previous seed used three unrelated personal names, leaving the
 * German installer app with zero open jobs. This pins the single source of
 * truth (`DEMO_INSTALLER_NAME`) for both the demo user and those jobs.
 */
import * as fs from "fs";
import * as path from "path";

const seedSource = fs.readFileSync(
  path.join(__dirname, "..", "..", "prisma", "seed.ts"),
  "utf8"
);

describe("demo installer job assignments", () => {
  it("defines a single DEMO_INSTALLER_NAME used for the demo installer user", () => {
    expect(seedSource).toContain('const DEMO_INSTALLER_NAME = "Demo Installer"');
    expect(seedSource).toMatch(/name:\s*DEMO_INSTALLER_NAME/);
  });

  it("assigns all three OPEN demo jobs to the demo installer identity", () => {
    const block = seedSource.split("OPEN jobs for the live installer demo")[1];
    expect(block).toBeDefined();
    const openSection = block.split("Create PhotoAsset records")[0];
    const assignments = openSection.match(/installer:\s*([A-Za-z_"][\w".]*)/g) ?? [];
    // Exactly the three OPEN jobs (j12/j13/j14), no other installer values.
    expect(assignments).toHaveLength(3);
    for (const assignment of assignments) {
      expect(assignment).toContain("DEMO_INSTALLER_NAME");
    }
  });
});
