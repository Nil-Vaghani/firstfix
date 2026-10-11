/**
 * Phase 7.10 regression tests — displayed photo status matches reality.
 *
 * A server-hydrated PENDING asset (seed placeholder, interrupted attempt,
 * R2-disabled Preview) is never an upload in progress: "läuft" requires a
 * real client upload operation, R2-disabled shows the unavailable message,
 * and stale PENDING is an honest "ausstehend" with retry. The verification
 * gate is untouched — every non-passing state still fails it, and nothing
 * here marks placeholders confirmed.
 */
import { checkHintDe, photoDisplayState, dePhoto } from "./de";
import { checkPasses, type CheckLike } from "./domain";

function photoCheck(overrides: Partial<CheckLike> = {}): CheckLike {
  return {
    id: "c1",
    label: "Photo",
    labelDe: "Foto",
    type: "PHOTO",
    required: true,
    unit: null,
    expectedMin: null,
    expectedMax: null,
    valueText: null,
    photoData: null,
    photoId: "p1",
    photoStatus: "PENDING",
    photoViewUrl: null,
    done: true,
    order: 0,
    ...overrides,
  };
}

describe("checkHintDe photo honesty", () => {
  it("never implies an active upload for a hydrated PENDING by default", () => {
    expect(checkHintDe(photoCheck())).toBe("Foto-Upload ausstehend");
  });

  it("shows running only while a real client upload is active", () => {
    expect(checkHintDe(photoCheck(), { storageAvailable: true, uploadActive: true })).toBe(
      "Foto-Upload läuft",
    );
  });

  it("shows unavailable (not running) when R2 is disabled", () => {
    expect(checkHintDe(photoCheck(), { storageAvailable: false })).toBe(dePhoto.storageDisabledTitle);
    expect(
      checkHintDe(photoCheck({ photoStatus: "UPLOADED" }), { storageAvailable: false }),
    ).toBe(dePhoto.storageDisabledTitle);
  });

  it("preserves uploaded, failed and missing states", () => {
    expect(checkHintDe(photoCheck({ photoStatus: "UPLOADED" }), { storageAvailable: true })).toBe(
      "Foto wartet auf Bestätigung",
    );
    expect(checkHintDe(photoCheck({ photoStatus: "FAILED" }), { storageAvailable: true })).toBe(
      "Foto-Upload fehlgeschlagen",
    );
    expect(
      checkHintDe(photoCheck({ photoId: null, photoStatus: null, done: false }), { storageAvailable: false }),
    ).toBe("Noch nicht erledigt");
  });

  it("keeps gate parity: every non-passing hint still fails the gate", () => {
    const failing: Array<[CheckLike, object?]> = [
      [photoCheck()],
      [photoCheck(), { storageAvailable: true, uploadActive: true }],
      [photoCheck(), { storageAvailable: false }],
      [photoCheck({ photoStatus: "FAILED" })],
    ];
    for (const [check, opts] of failing) {
      expect(checkPasses(check)).toBe(false);
      expect(checkHintDe(check, opts as { storageAvailable?: boolean; uploadActive?: boolean })).not.toBeNull();
    }
    const passing = photoCheck({ photoStatus: "CONFIRMED" });
    expect(checkPasses(passing)).toBe(true);
    expect(checkHintDe(passing)).toBeNull();
  });
});

describe("photoDisplayState", () => {
  it("keeps confirmed independent of storage and upload flags", () => {
    expect(
      photoDisplayState({ photoStatus: "CONFIRMED", uploading: false, storageAvailable: false }),
    ).toBe("confirmed");
  });

  it("prefers the disabled box over any pending state when R2 is off", () => {
    for (const status of ["PENDING", "UPLOADED", "FAILED", null] as const) {
      expect(photoDisplayState({ photoStatus: status, uploading: false, storageAvailable: false })).toBe(
        "disabled",
      );
    }
  });

  it("shows uploading only for a real in-flight operation", () => {
    expect(
      photoDisplayState({ photoStatus: "PENDING", uploading: true, storageAvailable: true }),
    ).toBe("uploading");
    expect(
      photoDisplayState({ photoStatus: null, uploading: true, storageAvailable: true }),
    ).toBe("uploading");
  });

  it("marks hydrated PENDING/UPLOADED with no active upload as stalled", () => {
    expect(
      photoDisplayState({ photoStatus: "PENDING", uploading: false, storageAvailable: true }),
    ).toBe("stalled");
    expect(
      photoDisplayState({ photoStatus: "UPLOADED", uploading: false, storageAvailable: true }),
    ).toBe("stalled");
  });

  it("keeps failed and idle states distinct", () => {
    expect(
      photoDisplayState({ photoStatus: "FAILED", uploading: false, storageAvailable: true }),
    ).toBe("failed");
    expect(photoDisplayState({ photoStatus: null, uploading: false, storageAvailable: true })).toBe("idle");
  });
});

describe("Preview regression (PNZ-BE-1013 shape)", () => {
  // Seed placeholder: done flag set, PENDING asset row, R2 disabled.
  const placeholder = photoCheck({ photoData: "seed://photo-placeholder" });

  it("renders unavailable — never running — with R2 disabled", () => {
    expect(checkHintDe(placeholder, { storageAvailable: false })).toBe(dePhoto.storageDisabledTitle);
    expect(
      photoDisplayState({ photoStatus: "PENDING", uploading: false, storageAvailable: false }),
    ).toBe("disabled");
  });

  it("does not confirm the placeholder and keeps the gate failing", () => {
    expect(placeholder.photoStatus).toBe("PENDING");
    expect(checkPasses(placeholder)).toBe(false);
    expect(checkHintDe(placeholder, { storageAvailable: false })).not.toBeNull();
  });
});
