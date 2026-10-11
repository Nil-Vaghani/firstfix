import { PrismaClient } from "@prisma/client";
import { JobStatus, JobType, CheckType } from "../src/lib/enums";
import { hashPassword } from "../src/lib/password";
import { assertSafeDbTarget } from "../src/lib/db-safety";

const prisma = new PrismaClient();

// ---- Checklist templates per job type --------------------------------------
// Each item: [label(EN), labelDe, type, required, unit?, min?, max?]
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
        const val = badReading && i === 0 ? max + (max - min) : mid; // out-of-range when badReading
        valueText = String(Number(val.toFixed(1)));
        if (badReading && i === 0) done = true; // recorded but out of range -> gate should flag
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

async function main() {
  // Production safety: the seed wipes every table below, so refuse anything
  // that is not a local/disposable target (or an explicitly opted-in
  // ALLOW_DEMO_SEED=true environment) BEFORE touching the database.
  // Never set ALLOW_DEMO_SEED in production.
  assertSafeDbTarget(process.env, "seed");

  // Clean slate - delete in correct order (respecting foreign keys)
  await prisma.visit.deleteMany();
  await prisma.checkItem.deleteMany();
  await prisma.job.deleteMany();
  await prisma.building.deleteMany();
  await prisma.subcontractor.deleteMany();
  await prisma.photoAsset.deleteMany();
  await prisma.user.deleteMany();
  await prisma.account.deleteMany();
  await prisma.session.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.organization.deleteMany();

  // Create demo organization
  const org = await prisma.organization.create({
    data: {
      name: "FirstFix Demo",
      slug: "demo",
    },
  });

  // Create demo users
  const passwordHash = await hashPassword("DemoPass123!");

  // Single source of truth for the live-installer demo identity: the OPEN
  // ASSIGNED demo jobs below must use this name, because the installer app
  // matches jobs via `installerName === authenticated user.name`.
  const DEMO_INSTALLER_NAME = "Demo Installer";

  const adminUser = await prisma.user.create({
    data: {
      email: "admin@demo.firstfix.app",
      passwordHash,
      name: "Demo Admin",
      role: "ORG_ADMIN",
      organizationId: org.id,
      status: "ACTIVE",
      emailVerified: new Date(),
    },
  });

  const opsUser = await prisma.user.create({
    data: {
      email: "ops@demo.firstfix.app",
      passwordHash,
      name: "Demo Ops",
      role: "OPS",
      organizationId: org.id,
      status: "ACTIVE",
      emailVerified: new Date(),
    },
  });

  const installerUser = await prisma.user.create({
    data: {
      email: "installer@demo.firstfix.app",
      passwordHash,
      name: DEMO_INSTALLER_NAME,
      role: "INSTALLER",
      organizationId: org.id,
      status: "ACTIVE",
      emailVerified: new Date(),
    },
  });

  const subs = await Promise.all([
    prisma.subcontractor.create({ data: { name: "Wärmetechnik Brandt GmbH", region: "Rhein-Neckar", contactName: "Stefan Brandt", organizationId: org.id } }),
    prisma.subcontractor.create({ data: { name: "HeizProfi Montage UG", region: "Berlin-Brandenburg", contactName: "Katrin Loose", organizationId: org.id } }),
    prisma.subcontractor.create({ data: { name: "Klima & Sanitär Yilmaz", region: "Rhein-Neckar", contactName: "Mehmet Yilmaz", organizationId: org.id } }),
    prisma.subcontractor.create({ data: { name: "Nordwärme Service GmbH", region: "Nürnberg", contactName: "Andrea Pohl", organizationId: org.id } }),
  ]);

  const blds = await Promise.all([
    prisma.building.create({ data: { street: "Augustaanlage 32", city: "Mannheim", postalCode: "68165", units: 18, heatingType: "Gasheizung (Bestand)", organizationId: org.id } }),
    prisma.building.create({ data: { street: "Seckenheimer Str. 110", city: "Mannheim", postalCode: "68165", units: 24, heatingType: "Gasheizung (Bestand)", organizationId: org.id } }),
    prisma.building.create({ data: { street: "Rudower Chaussee 54", city: "Berlin", postalCode: "12489", units: 40, heatingType: "Ölheizung (Bestand)", organizationId: org.id } }),
    prisma.building.create({ data: { street: "Karl-Marx-Allee 90", city: "Berlin", postalCode: "10243", units: 32, heatingType: "Fernwärme (Bestand)", organizationId: org.id } }),
    prisma.building.create({ data: { street: "Thurn-und-Taxis-Str. 24", city: "Nürnberg", postalCode: "90411", units: 12, heatingType: "Gasheizung (Bestand)", organizationId: org.id } }),
    prisma.building.create({ data: { street: "Käfertaler Str. 190", city: "Mannheim", postalCode: "68167", units: 28, heatingType: "Gasheizung (Bestand)", organizationId: org.id } }),
  ]);

  const D = (s: string) => new Date(s);
  let n = 1000;
  const jobNo = (city: string) => `PNZ-${city.slice(0, 2).toUpperCase()}-${++n}`;

  // Helper to create a job + its checks + visits
  async function job(opts: {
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

  // ---- Sub 0 (Brandt): strong performer — mostly first-time-fix ----
  const j1 = await job({ type: JobType.COMMISSION, status: JobStatus.CLOSED, bld: 0, sub: 0, installer: "T. Wagner", scheduled: "2026-04-08", fill: "full", visits: [{ date: "2026-04-08", reason: "Erstanfahrt" }], submittedAt: "2026-04-08", closedAt: "2026-04-09" });
  const j2 = await job({ type: JobType.INSTALL, status: JobStatus.CLOSED, bld: 1, sub: 0, installer: "T. Wagner", scheduled: "2026-04-15", fill: "full", visits: [{ date: "2026-04-15", reason: "Erstanfahrt" }], submittedAt: "2026-04-15", closedAt: "2026-04-16" });
  const j3 = await job({ type: JobType.COMMISSION, status: JobStatus.VERIFIED, bld: 5, sub: 0, installer: "L. Frey", scheduled: "2026-05-02", fill: "full", visits: [{ date: "2026-05-02", reason: "Erstanfahrt" }], submittedAt: "2026-05-02" });

  // ---- Sub 1 (HeizProfi Berlin): problem performer — repeat visits / rework ----
  const j4 = await job({ type: JobType.INSTALL, status: JobStatus.CLOSED, bld: 2, sub: 1, installer: "R. Schulz", scheduled: "2026-03-20", fill: "full", reworkReason: "Kondensatablauf fehlte, Dämmung unvollständig", visits: [{ date: "2026-03-20", reason: "Erstanfahrt" }, { date: "2026-03-28", reason: "Nacharbeit: Kondensatablauf nachrüsten" }, { date: "2026-04-05", reason: "Nacharbeit: Dämmung ergänzen" }], submittedAt: "2026-04-05", closedAt: "2026-04-06" });
  const j5 = await job({ type: JobType.COMMISSION, status: JobStatus.CLOSED, bld: 3, sub: 1, installer: "R. Schulz", scheduled: "2026-04-02", fill: "full", reworkReason: "Anlagendruck zu niedrig bei Erstanfahrt", visits: [{ date: "2026-04-02", reason: "Erstanfahrt" }, { date: "2026-04-11", reason: "Nacharbeit: Druck einstellen" }], submittedAt: "2026-04-11", closedAt: "2026-04-12" });
  const j6 = await job({ type: JobType.COMMISSION, status: JobStatus.REWORK, bld: 2, sub: 1, installer: "D. Krause", scheduled: "2026-05-10", fill: "full", reworkReason: "Vorlauftemperatur außerhalb des Sollbereichs; Reglerfoto unscharf", visits: [{ date: "2026-05-10", reason: "Erstanfahrt" }], submittedAt: "2026-05-10", badReading: true });

  // ---- Sub 2 (Yilmaz): average ----
  const j7 = await job({ type: JobType.INSTALL, status: JobStatus.CLOSED, bld: 0, sub: 2, installer: "K. Arslan", scheduled: "2026-04-22", fill: "full", visits: [{ date: "2026-04-22", reason: "Erstanfahrt" }], submittedAt: "2026-04-22", closedAt: "2026-04-23" });
  const j8 = await job({ type: JobType.COMMISSION, status: JobStatus.CLOSED, bld: 5, sub: 2, installer: "K. Arslan", scheduled: "2026-04-29", fill: "full", reworkReason: "Hydraulischer Abgleich nicht dokumentiert", visits: [{ date: "2026-04-29", reason: "Erstanfahrt" }, { date: "2026-05-06", reason: "Nacharbeit: Abgleich dokumentieren" }], submittedAt: "2026-05-06", closedAt: "2026-05-07" });
  const j9 = await job({ type: JobType.SURVEY, status: JobStatus.SUBMITTED, bld: 0, sub: 2, installer: "S. Demir", scheduled: "2026-05-18", fill: "full", visits: [{ date: "2026-05-18", reason: "Erstanfahrt" }], submittedAt: "2026-05-18" });

  // ---- Sub 3 (Nordwärme): strong ----
  const j10 = await job({ type: JobType.INSTALL, status: JobStatus.CLOSED, bld: 4, sub: 3, installer: "M. Huber", scheduled: "2026-04-25", fill: "full", visits: [{ date: "2026-04-25", reason: "Erstanfahrt" }], submittedAt: "2026-04-25", closedAt: "2026-04-26" });
  const j11 = await job({ type: JobType.COMMISSION, status: JobStatus.VERIFIED, bld: 4, sub: 3, installer: "M. Huber", scheduled: "2026-05-12", fill: "full", visits: [{ date: "2026-05-12", reason: "Erstanfahrt" }], submittedAt: "2026-05-12" });

  // ---- OPEN jobs for the live installer demo (incomplete, ASSIGNED) ----
  const j12 = await job({ type: JobType.COMMISSION, status: JobStatus.ASSIGNED, bld: 1, sub: 0, installer: DEMO_INSTALLER_NAME, scheduled: "2026-06-03", fill: "none", visits: [{ date: "2026-06-03", reason: "Erstanfahrt" }] });
  const j13 = await job({ type: JobType.INSTALL, status: JobStatus.ASSIGNED, bld: 3, sub: 1, installer: DEMO_INSTALLER_NAME, scheduled: "2026-06-03", fill: "partial", visits: [{ date: "2026-06-03", reason: "Erstanfahrt" }] });
  const j14 = await job({ type: JobType.SURVEY, status: JobStatus.ASSIGNED, bld: 4, sub: 3, installer: DEMO_INSTALLER_NAME, scheduled: "2026-06-04", fill: "none", visits: [{ date: "2026-06-04", reason: "Erstanfahrt" }] });

  // Create PhotoAsset records for demo PHOTO checks that have photoData (placeholder)
  // These are marked PENDING (not CONFIRMED) since they are just placeholders
  // and should not satisfy production verification gate
  const allJobs = [j1, j2, j3, j4, j5, j6, j7, j8, j9, j10, j11, j12, j13, j14];
  
  for (const j of allJobs) {
    const photoChecks = await prisma.checkItem.findMany({
      where: { jobId: j.id, type: "PHOTO" },
      select: { id: true, photoData: true, done: true },
    });

    for (const check of photoChecks) {
      if (check.photoData && check.done) {
        // Create a PhotoAsset record for demo purposes
        // Mark as PENDING so it does NOT satisfy production verification gate
        // The installer will need to actually upload a photo in the UI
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
            status: "PENDING",
            uploadedAt: new Date(),
            confirmedAt: null,
          },
        });

        // Link the PhotoAsset to the CheckItem
        await prisma.checkItem.update({
          where: { id: check.id },
          data: { photoId: photoAsset.id },
        });
      }
    }
  }

  const counts = {
    organizations: await prisma.organization.count(),
    users: await prisma.user.count(),
    subcontractors: await prisma.subcontractor.count(),
    buildings: await prisma.building.count(),
    jobs: await prisma.job.count(),
    checks: await prisma.checkItem.count(),
    visits: await prisma.visit.count(),
    photoAssets: await prisma.photoAsset.count(),
  };
  console.log("Seeded:", counts);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });