import { PrismaClient, Role } from "@prisma/client";
import { hashPassword } from "./password";

const prisma = new PrismaClient();

export interface TestUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  organizationId: string;
  passwordHash: string | null;
}

export interface TestOrg {
  id: string;
  name: string;
  slug: string;
}

export interface TestJob {
  id: string;
  jobNumber: string;
  organizationId: string;
  buildingId: string;
  subcontractorId: string;
  installerName: string;
  status: string;
}

export interface TestBuilding {
  id: string;
  organizationId: string;
}

export interface TestSubcontractor {
  id: string;
  organizationId: string;
}

export async function createTestOrg(name = "Test Org", slug = "test-org"): Promise<TestOrg> {
  return prisma.organization.create({
    data: { name, slug },
  });
}

export async function createTestUser(
  orgId: string,
  overrides: Partial<{
    email: string;
    name: string;
    role: Role;
    password: string;
  }> = {}
): Promise<TestUser> {
  const password = overrides.password || "TestPass123!";
  const passwordHash = await hashPassword(password);
  
  return prisma.user.create({
    data: {
      email: overrides.email || `test-${Date.now()}@example.com`,
      name: overrides.name || "Test User",
      role: (overrides.role as Role) || Role.INSTALLER,
      organizationId: orgId,
      status: "ACTIVE",
      emailVerified: new Date(),
      passwordHash,
    },
  });
}

export async function createTestBuilding(orgId: string): Promise<TestBuilding> {
  return prisma.building.create({
    data: {
      street: "Test Street 1",
      city: "Test City",
      postalCode: "12345",
      units: 10,
      heatingType: "Gasheizung (Bestand)",
      organizationId: orgId,
    },
  });
}

export async function createTestSubcontractor(orgId: string): Promise<TestSubcontractor> {
  return prisma.subcontractor.create({
    data: {
      name: "Test Subcontractor",
      region: "Test Region",
      contactName: "Test Contact",
      organizationId: orgId,
    },
  });
}

export async function createTestJob(
  orgId: string,
  buildingId: string,
  subcontractorId: string,
  installerName: string,
  overrides: Partial<{
    status: string;
    jobNumber: string;
  }> = {}
): Promise<TestJob> {
  return prisma.job.create({
    data: {
      jobNumber: overrides.jobNumber || `TEST-${Date.now()}`,
      type: "INSTALL",
      status: overrides.status || "ASSIGNED",
      scheduledDate: new Date(),
      installerName,
      organizationId: orgId,
      buildingId,
      subcontractorId,
    },
  });
}

export async function createTestCheck(jobId: string, overrides: Partial<{
  label: string;
  labelDe: string;
  type: string;
  required: boolean;
  done: boolean;
}> = {}) {
  return prisma.checkItem.create({
    data: {
      jobId,
      label: overrides.label || "Test Check",
      labelDe: overrides.labelDe || "Test Prüfpunkt",
      type: overrides.type || "BOOLEAN",
      required: overrides.required ?? true,
      done: overrides.done ?? false,
      order: 0,
    },
  });
}

export async function cleanupTestData(): Promise<void> {
  // Delete in order to respect foreign keys
  await prisma.checkItem.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.job.deleteMany();
  await prisma.building.deleteMany();
  await prisma.subcontractor.deleteMany();
  await prisma.user.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.organization.deleteMany();
}

export function generateTestEmail(): string {
  return `test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
}