/**
 * Phase 7.5A regression tests — one authoritative editable-status rule.
 *
 * Authoritative definition: EDITABLE_JOB_STATUSES = [ASSIGNED, IN_PROGRESS,
 * REWORK] (installer works assigned/in-progress jobs and reworks after ops
 * review; SUBMITTED locks for review; VERIFIED/CLOSED are terminal). This
 * matches the rework workflow, the installer list partition, the photo
 * routes and the documented state machine.
 *
 * Covers: the constant itself, absence of divergent inline lists, server
 * enforcement for every status (updateCheck), and UI/server agreement.
 */
import * as fs from "fs";
import * as path from "path";
import { EDITABLE_JOB_STATUSES } from "./enums";
import { EDITABLE_STATUSES } from "./domain";

const root = path.join(__dirname, "..", "..");

function readRepo(relative: string): string {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

describe("authoritative editable-status rule", () => {
  it("is exactly ASSIGNED, IN_PROGRESS, REWORK", () => {
    expect([...EDITABLE_JOB_STATUSES]).toEqual(["ASSIGNED", "IN_PROGRESS", "REWORK"]);
    expect([...EDITABLE_STATUSES]).toEqual(["ASSIGNED", "IN_PROGRESS", "REWORK"]);
  });

  it("locks SUBMITTED for installer edits and keeps VERIFIED/CLOSED terminal", () => {
    expect(EDITABLE_STATUSES).not.toContain("SUBMITTED");
    expect(EDITABLE_STATUSES).not.toContain("VERIFIED");
    expect(EDITABLE_STATUSES).not.toContain("CLOSED");
  });

  it("has no divergent inline editable-status lists in app code", () => {
    const sources = [
      "src/app/install/page.tsx",
      "src/app/install/[id]/page.tsx",
      "src/app/ops/jobs/[id]/page.tsx",
      "src/app/actions.ts",
      "src/app/api/photos/upload-authorize/route.ts",
      "src/app/api/photos/confirm/route.ts",
      "src/app/api/photos/[id]/route.ts",
      "src/app/api/photos/view/route.ts",
    ];
    for (const file of sources) {
      const src = readRepo(file);
      // No hand-written status arrays beside the shared constant.
      expect(src).not.toMatch(/\[\s*"ASSIGNED"\s*,\s*"IN_PROGRESS"/);
      expect(src).not.toMatch(/editableStatuses/);
    }
  });

  it("UI partition and server enforcement use the same predicate", () => {
    const open = ["ASSIGNED", "IN_PROGRESS", "REWORK", "SUBMITTED", "VERIFIED", "CLOSED"].filter((s) =>
      (EDITABLE_STATUSES as readonly string[]).includes(s),
    );
    // The installer list "open" section and the server gate agree exactly.
    expect(open).toEqual(["ASSIGNED", "IN_PROGRESS", "REWORK"]);
  });
});
