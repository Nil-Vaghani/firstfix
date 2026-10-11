/**
 * Phase B regression tests: German installer copy foundation.
 *
 * These tests pin the UI wording contracts without weakening any
 * domain gate assertions (see domain.test.ts — unchanged):
 * - German helpers reuse the enum single source of truth.
 * - `checkHintDe` returns null exactly when the gate passes.
 * - Submission errors never surface raw infrastructure text.
 * - `/ops` English labels are untouched (no global language switch).
 */

import {
  checkHintDe,
  jobStatusLabelDe,
  jobTypeLabelDe,
  submitErrorDe,
  CSRF_ERROR_DE,
  formatStillOpen,
} from "./de";
import { JobStatusLabels, JobTypeLabels } from "./enums";
import { checkPasses, STATUS_LABEL, type CheckLike } from "./domain";

function baseCheck(overrides: Partial<CheckLike> = {}): CheckLike {
  return {
    id: "c1",
    label: "Vorlauftemperatur",
    labelDe: "Vorlauftemperatur",
    type: "READING",
    required: true,
    unit: "°C",
    expectedMin: 30,
    expectedMax: 45,
    valueText: null,
    photoData: null,
    photoId: null,
    photoStatus: null,
    photoViewUrl: null,
    done: false,
    order: 0,
    ...overrides,
  };
}

describe("jobStatusLabelDe / jobTypeLabelDe", () => {
  it("covers every known status from the enum single source of truth", () => {
    for (const [status, expected] of Object.entries(JobStatusLabels)) {
      expect(jobStatusLabelDe(status)).toBe(expected);
    }
  });

  it("covers every known job type from the enum single source of truth", () => {
    for (const [type, expected] of Object.entries(JobTypeLabels)) {
      expect(jobTypeLabelDe(type)).toBe(expected);
    }
  });

  it("falls back to the raw code for unknown values instead of crashing", () => {
    expect(jobStatusLabelDe("SOME_FUTURE_STATUS")).toBe("SOME_FUTURE_STATUS");
    expect(jobTypeLabelDe("SOME_FUTURE_TYPE")).toBe("SOME_FUTURE_TYPE");
  });
});

describe("checkHintDe gate parity", () => {
  const cases: Array<{ name: string; check: CheckLike; hint: string | null }> = [
    { name: "incomplete reading", check: baseCheck(), hint: "Noch nicht erledigt" },
    { name: "valid reading", check: baseCheck({ valueText: "38.5", done: true }), hint: null },
    { name: "out-of-range reading still fails", check: baseCheck({ valueText: "60", done: true }), hint: expect.stringContaining("Sollbereichs") as unknown as string },
    { name: "non-numeric reading fails", check: baseCheck({ valueText: "abc", done: true }), hint: "Kein Messwert eingetragen" },
    { name: "missing photo", check: baseCheck({ type: "PHOTO", unit: null, expectedMin: null, expectedMax: null }), hint: "Noch nicht erledigt" },
    { name: "photo marked done without asset", check: baseCheck({ type: "PHOTO", unit: null, expectedMin: null, expectedMax: null, done: true }), hint: "Foto fehlt" },
    { name: "seed placeholder photo never passes", check: baseCheck({ type: "PHOTO", unit: null, expectedMin: null, expectedMax: null, photoData: "seed://photo-placeholder", done: true }), hint: "Foto fehlt" },
    { name: "pending photo upload", check: baseCheck({ type: "PHOTO", unit: null, expectedMin: null, expectedMax: null, photoId: "p1", photoStatus: "PENDING", done: true }), hint: "Foto-Upload ausstehend" },
    { name: "uploaded photo awaits confirmation", check: baseCheck({ type: "PHOTO", unit: null, expectedMin: null, expectedMax: null, photoId: "p1", photoStatus: "UPLOADED", done: true }), hint: "Foto wartet auf Bestätigung" },
    { name: "failed photo upload", check: baseCheck({ type: "PHOTO", unit: null, expectedMin: null, expectedMax: null, photoId: "p1", photoStatus: "FAILED", done: true }), hint: "Foto-Upload fehlgeschlagen" },
    { name: "confirmed linked photo passes", check: baseCheck({ type: "PHOTO", unit: null, expectedMin: null, expectedMax: null, photoId: "p1", photoStatus: "CONFIRMED", done: true }), hint: null },
    { name: "unconfirmed checkbox", check: baseCheck({ type: "BOOLEAN", unit: null, expectedMin: null, expectedMax: null, valueText: "false", done: false }), hint: "Noch nicht erledigt" },
    { name: "unchecked-but-done checkbox fails", check: baseCheck({ type: "BOOLEAN", unit: null, expectedMin: null, expectedMax: null, valueText: "false", done: true }), hint: "Nicht bestätigt" },
    { name: "confirmed checkbox passes", check: baseCheck({ type: "BOOLEAN", unit: null, expectedMin: null, expectedMax: null, valueText: "true", done: true }), hint: null },
  ];

  it.each(cases.map((c) => [c.name, c.check, c.hint] as const))(
    "%s",
    (_name, check, hint) => {
      if (hint === null) {
        expect(checkPasses(check)).toBe(true);
        expect(checkHintDe(check)).toBeNull();
      } else if (typeof hint === "string") {
        expect(checkPasses(check)).toBe(false);
        expect(checkHintDe(check)).toBe(hint);
      } else {
        // asymmetric matcher (e.g. out-of-range text with dynamic range)
        expect(checkPasses(check)).toBe(false);
        expect(checkHintDe(check)).toEqual(hint);
      }
    },
  );
});

describe("error copy never leaks internals", () => {
  it("submit error is German and contains no infrastructure text", () => {
    const msg = submitErrorDe();
    expect(msg).toContain("Pflichtprüfungen");
    expect(msg).not.toMatch(/R2|prisma|stack|Error:/i);
  });

  it("CSRF error is German", () => {
    expect(CSRF_ERROR_DE).toContain("neu laden");
  });

  it("still-open count uses correct singular/plural", () => {
    expect(formatStillOpen(1)).toBe("Noch 1 Pflichtpunkt offen");
    expect(formatStillOpen(3)).toBe("Noch 3 Pflichtpunkte offen");
  });
});

describe("ops stays English (no global language switch)", () => {
  it("STATUS_LABEL remains English", () => {
    expect(STATUS_LABEL["ASSIGNED"]).toBe("Assigned");
    expect(STATUS_LABEL["IN_PROGRESS"]).toBe("In progress");
    expect(STATUS_LABEL["SUBMITTED"]).toBe("Awaiting review");
    expect(STATUS_LABEL["REWORK"]).toBe("Rework required");
  });
});
