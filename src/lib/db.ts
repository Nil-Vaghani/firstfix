import { PrismaClient } from "@prisma/client";
import { validateEnv } from "./env";

validateEnv();

// Reuse a single PrismaClient across hot reloads in dev.
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaShutdownHookRegistered?: boolean;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

if (
  typeof process !== "undefined" &&
  typeof process.on === "function" &&
  !globalForPrisma.prismaShutdownHookRegistered
) {
  globalForPrisma.prismaShutdownHookRegistered = true;
  const disconnect = () => {
    void prisma.$disconnect().catch(() => {});
  };
  process.once("SIGTERM", disconnect);
  process.once("SIGINT", disconnect);
}
