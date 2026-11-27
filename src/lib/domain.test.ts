import {
  gateState,
  checkPasses,
  checkProblem,
  metrics,
  scorecards,
  topReworkDriver,
  computeReworkCostUsd,
  REWORK_COST_USD,
  fmtUsd,
  buildCertificateStatement,
  formatHeatingType,
  formatReworkReason,
  formatVisitReason,
  formatCheckLabel,
  type CheckLike,
  type JobLike,
  PhotoStatus,
} from "./domain";
import { CheckType, JobStatus, JobType } from "./enums";

describe("Domain Logic - Verification Gate", () => {
  describe("checkPasses", () => {
    it("should return false for incomplete BOOLEAN check", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });

    it("should return true for completed BOOLEAN check", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: "true", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(true);
    });

    it("should return false for BOOLEAN check with valueText false", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: "false", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });

    it("should return false for incomplete PHOTO check", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.PHOTO,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });

    it("should return true for completed PHOTO check with confirmed photo asset", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.PHOTO,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: "photo-123", photoStatus: "CONFIRMED" as PhotoStatus | null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(true);
    });

    it("should return false for completed PHOTO check with legacy seed placeholder (not allowed in production)", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.PHOTO,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: "seed://photo-placeholder", photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });

    it("should return false for PHOTO check with photoData but no photoId or seed placeholder", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.PHOTO,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: "data:image/jpeg;base64,abc", photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });

    it("should return false for PHOTO check with photoId but not CONFIRMED status", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.PHOTO,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: "photo-123", photoStatus: "PENDING" as PhotoStatus | null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });

    it("should return false for PHOTO check with photoId but FAILED status", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.PHOTO,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: "photo-123", photoStatus: "FAILED" as PhotoStatus | null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });
    it("should return false for READING with null value", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });
  });

    it("should return false for READING with non-numeric value", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: "abc", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });

    it("should return false for READING below minimum", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: "0.5", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });

    it("should return false for READING above maximum", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: "2.5", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });

    it("should return true for READING within range", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: "1.5", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(true);
    });

    it("should return true for READING at exact minimum", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: "1.0", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(true);
    });

    it("should return true for READING at exact maximum", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: "2.0", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkPasses(check)).toBe(true);
    });

    it("should return false for non-required incomplete check", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: false, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      };
      expect(checkPasses(check)).toBe(false);
    });
  });

  describe("checkProblem", () => {
    it("should return 'Not completed' for incomplete required check", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      };
      expect(checkProblem(check)).toBe("Not completed");
    });

    it("should return 'Not completed' for incomplete READING check", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      };
      expect(checkProblem(check)).toBe("Not completed");
    });

    it("should return 'Not completed' for incomplete PHOTO check", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.PHOTO,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      };
      expect(checkProblem(check)).toBe("Not completed");
    });

    it("should return 'Not completed' for incomplete BOOLEAN check", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: "false", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      };
      expect(checkProblem(check)).toBe("Not completed");
    });

    it("should return 'No reading entered' for READING with no value but done=true", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkProblem(check)).toBe("No reading entered");
    });

    it("should return 'Out of range' for out-of-range reading", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.READING,
        required: true, unit: "bar", expectedMin: 1.0, expectedMax: 2.0,
        valueText: "3.0", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkProblem(check)).toBe("Out of range (1–2 bar)");
    });

    it("should return 'Photo missing' for incomplete PHOTO check with done=true", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.PHOTO,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkProblem(check)).toBe("Photo missing");
    });

    it("should return 'Not confirmed' for incomplete BOOLEAN check with done=true", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: "false", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkProblem(check)).toBe("Not confirmed");
    });

    it("should return null for passing check", () => {
      const check: CheckLike = {
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: "true", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      };
      expect(checkProblem(check)).toBeNull();
    });
  });

  describe("gateState", () => {
    it("should block submission when required check is incomplete", () => {
      const checks: CheckLike[] = [{
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      }];
      const gate = gateState(checks);
      expect(gate.canSubmit).toBe(false);
      expect(gate.requiredTotal).toBe(1);
      expect(gate.requiredPassing).toBe(0);
      expect(gate.blocking.length).toBe(1);
    });

    it("should allow submission when all required checks pass", () => {
      const checks: CheckLike[] = [{
        id: "1", label: "Test", labelDe: "Test", type: CheckType.BOOLEAN,
        required: true, unit: null, expectedMin: null, expectedMax: null,
        valueText: "true", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0,
      }];
      const gate = gateState(checks);
      expect(gate.canSubmit).toBe(true);
      expect(gate.requiredTotal).toBe(1);
      expect(gate.requiredPassing).toBe(1);
      expect(gate.blocking.length).toBe(0);
    });

    it("should ignore non-required checks for blocking", () => {
      const checks: CheckLike[] = [
        { id: "1", label: "Req", labelDe: "Req", type: CheckType.BOOLEAN, required: true, unit: null, expectedMin: null, expectedMax: null, valueText: "true", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0 },
        { id: "2", label: "Opt", labelDe: "Opt", type: CheckType.BOOLEAN, required: false, unit: null, expectedMin: null, expectedMax: null, valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 1 },
      ];
      const gate = gateState(checks);
      expect(gate.canSubmit).toBe(true);
      expect(gate.requiredTotal).toBe(1);
      expect(gate.requiredPassing).toBe(1);
    });

    it("should block when any required check fails", () => {
      const checks: CheckLike[] = [
        { id: "1", label: "Req1", labelDe: "Req1", type: CheckType.BOOLEAN, required: true, unit: null, expectedMin: null, expectedMax: null, valueText: "true", photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: true, order: 0 },
        { id: "2", label: "Req2", labelDe: "Req2", type: CheckType.BOOLEAN, required: true, unit: null, expectedMin: null, expectedMax: null, valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 1 },
      ];
      const gate = gateState(checks);
      expect(gate.canSubmit).toBe(false);
      expect(gate.blocking.length).toBe(1);
    });

    it("should return canSubmit false when no required checks exist", () => {
      const checks: CheckLike[] = [{
        id: "1", label: "Opt", labelDe: "Opt", type: CheckType.BOOLEAN,
        required: false, unit: null, expectedMin: null, expectedMax: null,
        valueText: null, photoData: null, photoId: null, photoStatus: null, photoViewUrl: null, done: false, order: 0,
      }];
      const gate = gateState(checks);
      expect(gate.canSubmit).toBe(false);
      expect(gate.requiredTotal).toBe(0);
    });
  });

describe("Domain Logic - Metrics", () => {
  const createJob = (overrides: Partial<JobLike> = {}): JobLike => ({
    id: `job-${Math.random()}`,
    jobNumber: `JOB-${Math.random()}`,
    type: JobType.INSTALL,
    status: JobStatus.CLOSED,
    checks: [],
    visits: [{ id: "v1", date: new Date(), reason: "Erstanfahrt" }],
    subcontractorId: "sub-1",
    ...overrides,
  });

  describe("metrics", () => {
    it("should calculate first-time-fix rate correctly", () => {
      const jobs: JobLike[] = [
        createJob({ status: JobStatus.CLOSED, visits: [{ id: "v1", date: new Date(), reason: "Erstanfahrt" }] }),
        createJob({ status: JobStatus.CLOSED, visits: [{ id: "v1", date: new Date(), reason: "Erstanfahrt" }] }),
        createJob({ status: JobStatus.CLOSED, visits: [
          { id: "v1", date: new Date(), reason: "Erstanfahrt" },
          { id: "v2", date: new Date(), reason: "Nacharbeit" },
        ] }),
      ];
      const m = metrics(jobs);
      expect(m.finishedJobs).toBe(3);
      expect(m.firstTimeFix).toBe(2);
      expect(m.firstTimeFixRate).toBeCloseTo(2/3);
    });

    it("should count rework visits correctly", () => {
      const jobs: JobLike[] = [
        createJob({ visits: [{ id: "v1", date: new Date(), reason: "Erstanfahrt" }] }),
        createJob({ visits: [
          { id: "v1", date: new Date(), reason: "Erstanfahrt" },
          { id: "v2", date: new Date(), reason: "Nacharbeit" },
        ] }),
        createJob({ visits: [
          { id: "v1", date: new Date(), reason: "Erstanfahrt" },
          { id: "v2", date: new Date(), reason: "Nacharbeit 1" },
          { id: "v3", date: new Date(), reason: "Nacharbeit 2" },
        ] }),
      ];
      const m = metrics(jobs);
      expect(m.reworkVisits).toBe(3); // 1 + 2 = 3
    });

    it("should handle zero finished jobs", () => {
      const jobs: JobLike[] = [
        createJob({ status: JobStatus.ASSIGNED }),
        createJob({ status: JobStatus.IN_PROGRESS }),
      ];
      const m = metrics(jobs);
      expect(m.finishedJobs).toBe(0);
      expect(m.firstTimeFixRate).toBe(0);
      expect(m.reworkVisits).toBe(0);
    });
  });

  describe("scorecards", () => {
    it("should group by subcontractor", () => {
      const jobs: JobLike[] = [
        createJob({ subcontractorId: "sub-1", status: JobStatus.CLOSED, visits: [{ id: "v1", date: new Date(), reason: "Erstanfahrt" }] }),
        createJob({ subcontractorId: "sub-1", status: JobStatus.CLOSED, visits: [{ id: "v1", date: new Date(), reason: "Erstanfahrt" }] }),
        createJob({ subcontractorId: "sub-2", status: JobStatus.CLOSED, visits: [{ id: "v1", date: new Date(), reason: "Erstanfahrt" }] }),
      ];
      const cards = scorecards(jobs);
      expect(cards.length).toBe(2);
      expect(cards.find(c => c.subcontractorId === "sub-1")?.totalJobs).toBe(2);
      expect(cards.find(c => c.subcontractorId === "sub-2")?.totalJobs).toBe(1);
    });
  });

  describe("topReworkDriver", () => {
    it("should identify subcontractor with most rework", () => {
      const jobs: JobLike[] = [
        createJob({ subcontractorId: "sub-1", status: JobStatus.CLOSED, visits: [{ id: "v1", date: new Date(), reason: "Erstanfahrt" }] }),
        createJob({ subcontractorId: "sub-2", status: JobStatus.CLOSED, visits: [
          { id: "v1", date: new Date(), reason: "Erstanfahrt" },
          { id: "v2", date: new Date(), reason: "Nacharbeit" },
        ] }),
        createJob({ subcontractorId: "sub-2", status: JobStatus.CLOSED, visits: [
          { id: "v1", date: new Date(), reason: "Erstanfahrt" },
          { id: "v2", date: new Date(), reason: "Nacharbeit" },
        ] }),
      ];
      const driver = topReworkDriver(jobs);
      expect(driver).not.toBeNull();
      expect(driver?.subcontractorId).toBe("sub-2");
      expect(driver?.reworkVisits).toBe(2);
    });

    it("should return null when no rework exists", () => {
      const jobs: JobLike[] = [
        createJob({ subcontractorId: "sub-1", status: JobStatus.CLOSED, visits: [{ id: "v1", date: new Date(), reason: "Erstanfahrt" }] }),
      ];
      const driver = topReworkDriver(jobs);
      expect(driver).toBeNull();
    });
  });

  describe("Domain Translation Formatters", () => {
    it("formats heating types correctly to English", () => {
      expect(formatHeatingType("Ölheizung (Bestand)")).toBe("Oil heating (existing)");
      expect(formatHeatingType("Gasheizung (Bestand)")).toBe("Gas heating (existing)");
      expect(formatHeatingType("Fernwärme (Bestand)")).toBe("District heating (existing)");
      expect(formatHeatingType("Wärmepumpe")).toBe("Heat pump");
      expect(formatHeatingType(null)).toBe("Not specified");
      expect(formatHeatingType("Solar")).toBe("Solar");
    });

    it("formats rework reasons correctly to English", () => {
      expect(formatReworkReason("Kondensatablauf fehlte, Dämmung unvollständig")).toBe(
        "Condensate drain was missing, pipe insulation incomplete"
      );
      expect(formatReworkReason("Nacharbeit: Kondensatablauf fehlte, Dämmung unvollständig")).toBe(
        "Rework: Condensate drain was missing, pipe insulation incomplete"
      );
      expect(formatReworkReason(null)).toBeNull();
      expect(formatReworkReason("Custom English reason")).toBe("Custom English reason");
    });

    it("formats visit reasons correctly to English", () => {
      expect(formatVisitReason("Erstanfahrt")).toBe("Initial site visit");
      expect(formatVisitReason("Nacharbeit: Kondensatablauf nachrüsten")).toBe(
        "Rework: Retrofit condensate drain"
      );
      expect(formatVisitReason("Nacharbeit: Dämmung ergänzen")).toBe(
        "Rework: Complete pipe insulation"
      );
      expect(formatVisitReason("Site survey")).toBe("Site survey");
    });

    it("formats check labels correctly to English", () => {
      expect(formatCheckLabel({ label: "Custom English Check", labelDe: "Prüfpunkt" })).toBe(
        "Custom English Check"
      );
      expect(formatCheckLabel({ label: null, labelDe: "Foto: Bestandsheizung" })).toBe(
        "Photo: existing heating system"
      );
      expect(formatCheckLabel({ label: "", labelDe: "Anlagendruck" })).toBe("System pressure");
    });
  });

  describe("computeReworkCostUsd & fmtUsd", () => {
    it("computes rework cost for positive visits", () => {
      expect(computeReworkCostUsd(2, REWORK_COST_USD)).toBe(560);
      expect(computeReworkCostUsd(1)).toBe(REWORK_COST_USD);
    });

    it("returns 0 for zero visits", () => {
      expect(computeReworkCostUsd(0, REWORK_COST_USD)).toBe(0);
    });

    it("returns 0 for missing, undefined, null, NaN, or negative inputs", () => {
      expect(computeReworkCostUsd(undefined, REWORK_COST_USD)).toBe(0);
      expect(computeReworkCostUsd(null, REWORK_COST_USD)).toBe(0);
      expect(computeReworkCostUsd(Number.NaN, REWORK_COST_USD)).toBe(0);
      expect(computeReworkCostUsd(2, null)).toBe(0);
      expect(computeReworkCostUsd(2, Number.NaN)).toBe(0);
      expect(computeReworkCostUsd(-3, REWORK_COST_USD)).toBe(0);
    });

    it("fmtUsd never returns $NaN on non-finite values", () => {
      expect(fmtUsd(0)).toBe("$0");
      expect(fmtUsd(560)).toBe("$560");
      expect(fmtUsd(Number.NaN)).toBe("$0");
      expect(fmtUsd(Number.POSITIVE_INFINITY)).toBe("$0");
    });
  });

  describe("buildCertificateStatement", () => {
    const passingCheck: CheckLike = {
      id: "c1",
      label: "System pressure",
      labelDe: "Anlagendruck",
      type: CheckType.READING,
      required: true,
      unit: "bar",
      expectedMin: 1,
      expectedMax: 2,
      valueText: "1.5",
      photoData: null,
      photoId: null,
      photoStatus: null,
      photoViewUrl: null,
      done: true,
      order: 0,
    };

    const failingCheck: CheckLike = {
      ...passingCheck,
      id: "c2",
      valueText: "3.5",
    };

    it("never renders unless every required check passed and job is VERIFIED/CLOSED", () => {
      // Failing checks block statement even if VERIFIED or CLOSED
      expect(
        buildCertificateStatement({
          checks: [passingCheck, failingCheck],
          status: JobStatus.VERIFIED,
          recordedDate: new Date("2026-05-12T10:00:00Z"),
          installerName: "M. Huber",
          verifierName: "Kara Fischer",
          verifiedAt: new Date("2026-05-12T14:30:00Z"),
        })
      ).toBeNull();

      expect(
        buildCertificateStatement({
          checks: [passingCheck, failingCheck],
          status: JobStatus.CLOSED,
          recordedDate: new Date("2026-05-12T10:00:00Z"),
          installerName: "M. Huber",
          verifierName: "Kara Fischer",
          verifiedAt: new Date("2026-05-12T14:30:00Z"),
        })
      ).toBeNull();

      // Non-terminal statuses always blocked, even if all checks pass
      for (const nonPrintStatus of [
        JobStatus.ASSIGNED,
        JobStatus.IN_PROGRESS,
        JobStatus.SUBMITTED,
        JobStatus.REWORK,
      ]) {
        expect(
          buildCertificateStatement({
            checks: [passingCheck],
            status: nonPrintStatus,
            recordedDate: new Date("2026-05-12T10:00:00Z"),
            installerName: "M. Huber",
            verifierName: "Kara Fischer",
            verifiedAt: new Date("2026-05-12T14:30:00Z"),
          })
        ).toBeNull();
      }

      // Empty checks blocked
      expect(
        buildCertificateStatement({
          checks: [],
          status: JobStatus.VERIFIED,
          recordedDate: new Date("2026-05-12T10:00:00Z"),
          installerName: "M. Huber",
          verifierName: "Kara Fischer",
          verifiedAt: new Date("2026-05-12T14:30:00Z"),
        })
      ).toBeNull();
    });

    it("renders factual check-based statement when all required checks pass and status is VERIFIED or CLOSED", () => {
      for (const validStatus of [JobStatus.VERIFIED, JobStatus.CLOSED]) {
        const statement = buildCertificateStatement({
          checks: [passingCheck],
          status: validStatus,
          recordedDate: new Date("2026-05-12T10:00:00Z"),
          installerName: "M. Huber",
          verifierName: "Kara Fischer",
          verifiedAt: new Date("2026-05-12T14:30:00Z"),
        });
        expect(statement).not.toBeNull();
        expect(statement).toContain("The checks listed above were recorded as passed for this job on");
        expect(statement).toContain("by M. Huber. Verified by Kara Fischer on");
        expect(statement).not.toContain("tightness testing");
        expect(statement).not.toContain("hydraulic calibration");
        expect(statement).not.toContain("industry standards");
      }
    });
  });
});