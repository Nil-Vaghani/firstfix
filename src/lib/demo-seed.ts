import { prisma } from "./db";
import { JobStatus, JobType, CheckType } from "./enums";
import { hashPassword } from "./password";
import { logger } from "./logger";
import { isProduction } from "./env";

type Tpl = [string, string, CheckType, boolean, string?, number?, number?];

const TEMPLATES: Record<string, Tpl[]> = {
  [JobType.SURVEY]: [
    ["Photo: existing heating system", "Foto: Bestandsheizung", CheckType.PHOTO, true],
    ["Photo: meter / connection point", "Foto: Zähler / Hausanschluss", CheckType.PHOTO, true],
    ["Boiler room accessible", "Heizraum zugänglich", CheckType.BOOLEAN, true],
    ["Flow temperature (existing)", "Vorlauftemperatur (Bestand)", CheckType.READING, true, "°C", 40, 80],
  ],
  [JobType.INSTALL]: [
    ["Photo: heat pump unit installed", "Foto: Wärmepumpe installiert", CheckType.PHOTO, true],
    ["Photo: hydraulic connections", "Foto: Hydraulische Anschlüsse", CheckType.PHOTO, true],
    ["Photo: electrical connection", "Foto: Elektrischer Anschluss", CheckType.PHOTO, true],
    ["Pipework insulated", "Rohrleitungen gedämmt", CheckType.BOOLEAN, true],
    ["Condensate drain connected", "Kondensatablauf angeschlossen", CheckType.BOOLEAN, true],
  ],
  [JobType.COMMISSION]: [
    ["System pressure", "Anlagendruck", CheckType.READING, true, "bar", 1.0, 2.0],
    ["Flow temperature", "Vorlauftemperatur", CheckType.READING, true, "°C", 30, 55],
    ["Photo: control unit display", "Foto: Reglerdisplay", CheckType.PHOTO, true],
    ["Hydraulic balancing done", "Hydraulischer Abgleich erfolgt", CheckType.BOOLEAN, true],
    ["Customer handover signed", "Kundenübergabe unterschrieben", CheckType.BOOLEAN, true],
  ],
};

function checksFor(type: string, fill: "none" | "partial" | "full", badReading = false) {
  const tpl = TEMPLATES[type];
  return tpl.map((t, i) => {
    const [label, labelDe, ctype, required, unit, min, max] = t;
    let done = false;
    let valueText: string | null = null;
    let photoData: string | null = null;
    const shouldFill = fill === "full" || (fill === "partial" && i < Math.floor(tpl.length / 2));
    if (shouldFill) {
      done = true;
      if (ctype === CheckType.READING && min != null && max != null) {
        const mid = (min + max) / 2;
        const val = badReading && i === 0 ? max + (max - min) : mid;
        valueText = String(Number(val.toFixed(1)));
        if (badReading && i === 0) done = true;
      }
      if (ctype === CheckType.BOOLEAN) valueText = "true";
      if (ctype === CheckType.PHOTO) photoData = "seed://photo-placeholder";
    }
    return {
      label,
      labelDe,
      type: ctype,
      required,
      unit: unit ?? null,
      expectedMin: min ?? null,
      expectedMax: max ?? null,
      valueText,
      photoData,
      done,
      order: i,
    };
  });
}

let seedingPromise: Promise<void> | null = null;

export function isDemoMode(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (isProduction(env) && env.ALLOW_DEMO_IN_PRODUCTION !== "true") {
    return false;
  }
  if (env.ENABLE_DEMO_MODE !== undefined) {
    return env.ENABLE_DEMO_MODE === "true";
  }
  // Backward-compatible fallback for legacy DEMO_MODE / NEXT_PUBLIC_DEMO_MODE.
  return env.DEMO_MODE === "true" || env.NEXT_PUBLIC_DEMO_MODE === "true";
}

export async function ensureDemoSeed(): Promise<void> {
  if (!isDemoMode()) {
    logger.warn("demo_seed.disabled", {
      message: "[DemoSeed] Refusing to run demo seed: demo mode is disabled",
    });
    return;
  }
  // Concurrency guard: avoid concurrent seed runs in the same instance
  if (seedingPromise) {
    return seedingPromise;
  }
  seedingPromise = runSeed();
  try {
    await seedingPromise;
  } finally {
    seedingPromise = null;
  }
}

async function runSeed(): Promise<void> {
  try {
    const demoPassword = process.env.DEMO_PASSWORD;
    const opsEmail = process.env.DEMO_OPS_EMAIL;
    const adminEmail = process.env.DEMO_ADMIN_EMAIL;
    const installerEmail = process.env.DEMO_INSTALLER_EMAIL;

    if (!demoPassword || !opsEmail || !adminEmail || !installerEmail) {
      logger.warn("demo_seed.missing_env");
      return;
    }

    const existingOps = await prisma.user.findFirst({
      where: { email: opsEmail },
      select: { id: true },
    });

    if (existingOps) {
      return;
    }

    logger.info("demo_seed.initializing");

    // Find or create organization
    const org = (await prisma.organization.findFirst({
      where: { slug: "demo" },
    })) ?? (await prisma.organization.create({
      data: {
        name: "FirstFix Demo",
        slug: "demo",
      },
    }));

    const passwordHash = await hashPassword(demoPassword);
    const DEMO_INSTALLER_NAME = "Marcus Weber";

    const [, , installerUser] = await Promise.all([
      prisma.user.upsert({
        where: { email: adminEmail },
        update: { passwordHash, status: "ACTIVE" },
        create: {
          email: adminEmail,
          passwordHash,
          name: "Alex Becker",
          role: "ORG_ADMIN",
          organizationId: org.id,
          status: "ACTIVE",
          emailVerified: new Date(),
        },
      }),
      prisma.user.upsert({
        where: { email: opsEmail },
        update: { passwordHash, status: "ACTIVE" },
        create: {
          email: opsEmail,
          passwordHash,
          name: "Kara Fischer",
          role: "OPS",
          organizationId: org.id,
          status: "ACTIVE",
          emailVerified: new Date(),
        },
      }),
      prisma.user.upsert({
        where: { email: installerEmail },
        update: { passwordHash, status: "ACTIVE" },
        create: {
          email: installerEmail,
          passwordHash,
          name: DEMO_INSTALLER_NAME,
          role: "INSTALLER",
          organizationId: org.id,
          status: "ACTIVE",
          emailVerified: new Date(),
        },
      }),
    ]);

    // Check if jobs exist
    const jobCount = await prisma.job.count({
      where: { organizationId: org.id },
    });

    if (jobCount === 0) {
      const subs = await Promise.all([
        prisma.subcontractor.create({ data: { name: "Apex Climate Systems", region: "Austin, TX", contactName: "Stefan Brandt", organizationId: org.id } }),
        prisma.subcontractor.create({ data: { name: "Vanguard Hydronics", region: "Denver, CO", contactName: "Katrin Loose", organizationId: org.id } }),
        prisma.subcontractor.create({ data: { name: "Nordic Heat Partners", region: "Boston, MA", contactName: "Mehmet Yilmaz", organizationId: org.id } }),
        prisma.subcontractor.create({ data: { name: "Summit Mechanical", region: "Seattle, WA", contactName: "Andrea Pohl", organizationId: org.id } }),
      ]);

      const blds = await Promise.all([
        prisma.building.create({ data: { street: "1204 Congress Ave", city: "Austin", postalCode: "78701", units: 18, heatingType: "Gas Furnace (Existing)", organizationId: org.id } }),
        prisma.building.create({ data: { street: "850 E 17th Ave", city: "Denver", postalCode: "80218", units: 24, heatingType: "Gas Furnace (Existing)", organizationId: org.id } }),
        prisma.building.create({ data: { street: "340 Commonwealth Ave", city: "Boston", postalCode: "02115", units: 40, heatingType: "Oil Boiler (Existing)", organizationId: org.id } }),
        prisma.building.create({ data: { street: "2201 Westlake Ave", city: "Seattle", postalCode: "98121", units: 32, heatingType: "District Steam (Existing)", organizationId: org.id } }),
        prisma.building.create({ data: { street: "450 Colorado Blvd", city: "Denver", postalCode: "80206", units: 12, heatingType: "Gas Furnace (Existing)", organizationId: org.id } }),
        prisma.building.create({ data: { street: "701 Brazos St", city: "Austin", postalCode: "78701", units: 28, heatingType: "Gas Furnace (Existing)", organizationId: org.id } }),
      ]);

      const D = (s: string) => new Date(s);
      let n = 1000;
      const jobNo = (city: string) => `FF-${city.slice(0, 2).toUpperCase()}-${++n}`;

      async function makeJob(opts: {
        type: JobType;
        status: JobStatus;
        bld: number;
        sub: number;
        installer: string;
        scheduled: string;
        fill: "none" | "partial" | "full";
        visits: { date: string; reason: string }[];
        reworkReason?: string;
        submittedAt?: string;
        closedAt?: string;
        badReading?: boolean;
      }) {
        const b = blds[opts.bld];
        return prisma.job.create({
          data: {
            jobNumber: jobNo(b.city),
            type: opts.type,
            status: opts.status,
            scheduledDate: D(opts.scheduled),
            installerId: opts.installer === DEMO_INSTALLER_NAME ? installerUser.id : null,
            installerName: opts.installer,
            organizationId: org.id,
            buildingId: b.id,
            subcontractorId: subs[opts.sub].id,
            reworkReason: opts.reworkReason ?? null,
            submittedAt: opts.submittedAt ? D(opts.submittedAt) : null,
            closedAt: opts.closedAt ? D(opts.closedAt) : null,
            checks: { create: checksFor(opts.type, opts.fill, opts.badReading) },
            visits: { create: opts.visits.map((v) => ({ date: D(v.date), reason: v.reason })) },
          },
        });
      }

      const j1 = await makeJob({ type: JobType.COMMISSION, status: JobStatus.CLOSED, bld: 0, sub: 0, installer: "T. Wagner", scheduled: "2026-04-08", fill: "full", visits: [{ date: "2026-04-08", reason: "Initial Visit" }], submittedAt: "2026-04-08", closedAt: "2026-04-09" });
      const j2 = await makeJob({ type: JobType.INSTALL, status: JobStatus.CLOSED, bld: 1, sub: 0, installer: "T. Wagner", scheduled: "2026-04-15", fill: "full", visits: [{ date: "2026-04-15", reason: "Initial Visit" }], submittedAt: "2026-04-15", closedAt: "2026-04-16" });
      const j3 = await makeJob({ type: JobType.COMMISSION, status: JobStatus.VERIFIED, bld: 5, sub: 0, installer: "L. Frey", scheduled: "2026-05-02", fill: "full", visits: [{ date: "2026-05-02", reason: "Initial Visit" }], submittedAt: "2026-05-02" });
      const j4 = await makeJob({ type: JobType.INSTALL, status: JobStatus.CLOSED, bld: 2, sub: 1, installer: "R. Schulz", scheduled: "2026-03-20", fill: "full", reworkReason: "Condensate drain was missing, pipe insulation incomplete", visits: [{ date: "2026-03-20", reason: "Initial Visit" }, { date: "2026-03-28", reason: "Rework: Install condensate drain" }, { date: "2026-04-05", reason: "Rework: Add pipe insulation" }], submittedAt: "2026-04-05", closedAt: "2026-04-06" });
      const j5 = await makeJob({ type: JobType.COMMISSION, status: JobStatus.CLOSED, bld: 3, sub: 1, installer: "R. Schulz", scheduled: "2026-04-02", fill: "full", reworkReason: "System pressure too low during initial visit", visits: [{ date: "2026-04-02", reason: "Initial Visit" }, { date: "2026-04-11", reason: "Rework: Adjust system pressure" }], submittedAt: "2026-04-11", closedAt: "2026-04-12" });
      const j6 = await makeJob({ type: JobType.COMMISSION, status: JobStatus.REWORK, bld: 2, sub: 1, installer: "D. Krause", scheduled: "2026-05-10", fill: "full", reworkReason: "Supply temperature outside target range; control display photo blurred", visits: [{ date: "2026-05-10", reason: "Initial Visit" }], submittedAt: "2026-05-10", badReading: true });
      const j7 = await makeJob({ type: JobType.INSTALL, status: JobStatus.CLOSED, bld: 0, sub: 2, installer: "K. Arslan", scheduled: "2026-04-22", fill: "full", visits: [{ date: "2026-04-22", reason: "Initial Visit" }], submittedAt: "2026-04-22", closedAt: "2026-04-23" });
      const j8 = await makeJob({ type: JobType.COMMISSION, status: JobStatus.CLOSED, bld: 5, sub: 2, installer: "K. Arslan", scheduled: "2026-04-29", fill: "full", reworkReason: "Hydraulic balancing not documented", visits: [{ date: "2026-04-29", reason: "Initial Visit" }, { date: "2026-05-06", reason: "Rework: Document hydraulic balancing" }], submittedAt: "2026-05-06", closedAt: "2026-05-07" });
      const j9 = await makeJob({ type: JobType.SURVEY, status: JobStatus.SUBMITTED, bld: 0, sub: 2, installer: "S. Demir", scheduled: "2026-05-18", fill: "full", visits: [{ date: "2026-05-18", reason: "Initial Visit" }], submittedAt: "2026-05-18" });
      const j10 = await makeJob({ type: JobType.INSTALL, status: JobStatus.CLOSED, bld: 4, sub: 3, installer: "M. Huber", scheduled: "2026-04-25", fill: "full", visits: [{ date: "2026-04-25", reason: "Initial Visit" }], submittedAt: "2026-04-25", closedAt: "2026-04-26" });
      const j11 = await makeJob({ type: JobType.COMMISSION, status: JobStatus.VERIFIED, bld: 4, sub: 3, installer: "M. Huber", scheduled: "2026-05-12", fill: "full", visits: [{ date: "2026-05-12", reason: "Initial Visit" }], submittedAt: "2026-05-12" });
      const j12 = await makeJob({ type: JobType.COMMISSION, status: JobStatus.ASSIGNED, bld: 1, sub: 0, installer: DEMO_INSTALLER_NAME, scheduled: "2026-06-03", fill: "none", visits: [{ date: "2026-06-03", reason: "Initial Visit" }] });
      const j13 = await makeJob({ type: JobType.INSTALL, status: JobStatus.ASSIGNED, bld: 3, sub: 1, installer: DEMO_INSTALLER_NAME, scheduled: "2026-06-03", fill: "partial", visits: [{ date: "2026-06-03", reason: "Initial Visit" }] });
      const j14 = await makeJob({ type: JobType.SURVEY, status: JobStatus.ASSIGNED, bld: 4, sub: 3, installer: DEMO_INSTALLER_NAME, scheduled: "2026-06-04", fill: "none", visits: [{ date: "2026-06-04", reason: "Initial Visit" }] });

      const allJobs = [j1, j2, j3, j4, j5, j6, j7, j8, j9, j10, j11, j12, j13, j14];
      for (const j of allJobs) {
        const photoChecks = await prisma.checkItem.findMany({
          where: { jobId: j.id, type: "PHOTO" },
          select: { id: true, photoData: true, done: true },
        });

        const isHistorical =
          j.status === JobStatus.CLOSED ||
          j.status === JobStatus.VERIFIED ||
          j.status === JobStatus.SUBMITTED;

        for (const check of photoChecks) {
          if (check.photoData && check.done) {
            const isConfirmed = isHistorical;
            const photoAsset = await prisma.photoAsset.create({
              data: {
                organizationId: org.id,
                jobId: j.id,
                checkItemId: check.id,
                uploadedById: installerUser.id,
                objectKey: `demo/${org.id}/${j.id}/${check.id}/placeholder.jpg`,
                filename: "placeholder.jpg",
                contentType: "image/jpeg",
                sizeBytes: 1024,
                width: 800,
                height: 600,
                status: isConfirmed ? "CONFIRMED" : "PENDING",
                uploadedAt: j.submittedAt ?? new Date(),
                confirmedAt: isConfirmed ? (j.submittedAt ?? new Date()) : null,
              },
            });

            await prisma.checkItem.update({
              where: { id: check.id },
              data: { photoId: photoAsset.id },
            });
          }
        }
      }
    }

    logger.info("demo_seed.completed");
  } catch (err) {
    logger.error("demo_seed.failed", { error: err });
  }
}
