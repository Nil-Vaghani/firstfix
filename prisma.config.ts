import "dotenv/config";
import { defineConfig } from "prisma/config";

// Safe placeholder used only when DATABASE_URL is unset (e.g. `prisma generate`
// during `npm install` / Vercel Preview builds). Runtime `src/lib/env.ts` still
// fails fast if DATABASE_URL is missing.
const FALLBACK_GENERATE_DATABASE_URL =
  "postgresql://prisma:prisma@127.0.0.1:5432/prisma?schema=public";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL?.trim() || FALLBACK_GENERATE_DATABASE_URL,
  },
});
