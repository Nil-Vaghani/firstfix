import NextAuth, { DefaultSession, type NextAuthConfig } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { validateCredentials } from "@/lib/auth";
import { checkLoginAllowed } from "@/lib/login-throttle";
import { getClientIpFromHeaders } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isDemoMode } from "@/lib/demo-seed";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: string;
      organizationId: string;
      organizationSlug: string;
      tokenVersion?: number;
    };
  }

  interface User {
    role: string;
    organizationId: string;
    organizationSlug: string;
    tokenVersion?: number;
  }
}

// The JWT type extends `Record<string, unknown>`, so custom claims are read
// back with explicit casts at the single place they are consumed below.

export const authConfig: NextAuthConfig = {
  adapter: PrismaAdapter(prisma),
  // Host and secret are explicit (never hardcoded, never logged):
  // - trustHost: Preview and Production run behind Vercel's edge on HTTPS,
  //   so forwarded host/proto headers are honored there. Local dev stays on
  //   localhost, which Auth.js trusts regardless.
  // - secret: Auth.js v5 also honours AUTH_SECRET; NEXTAUTH_SECRET is the
  //   documented fallback (see DEPLOY.md). Missing secret fails at runtime,
  //   never silently.
  trustHost: true,
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  // Cookie policy mirrors Auth.js secure defaults and states them plainly:
  // httpOnly + Secure in production (+ __Secure- name prefix), SameSite=Lax
  // (strict would also serve the credentials flow, but Lax is the safe
  // default that keeps any future OAuth redirect flow working).
  useSecureCookies: process.env.NODE_ENV === "production",
  session: {
    // Credentials sign-in is only supported with the JWT strategy: the
    // database strategy throws `UnsupportedStrategy` on credentials login,
    // which broke every authenticated page (e.g. /ops). Identity claims
    // (id/role/organization) travel in the signed JWT via the callbacks
    // below; server-side authorization still re-validates against the DB.
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        rememberMe: { label: "Remember me", type: "checkbox" },
        demoRole: { label: "Demo Role", type: "text" },
      },
      async authorize(credentials, req) {
        const demoEnabled = isDemoMode();

        if (credentials?.demoRole) {
          if (!demoEnabled) {
            return null;
          }
          const role = credentials.demoRole as string;
          const roleEmailMap: Record<string, string | undefined> = {
            ops: process.env.DEMO_OPS_EMAIL,
            installer: process.env.DEMO_INSTALLER_EMAIL,
            admin: process.env.DEMO_ADMIN_EMAIL,
          };
          const targetEmail = roleEmailMap[role];
          const targetRole =
            role === "ops"
              ? "OPS"
              : role === "installer"
                ? "INSTALLER"
                : role === "admin"
                  ? "ORG_ADMIN"
                  : null;
          if (!targetRole && !targetEmail) return null;

          const { ensureDemoSeed } = await import("@/lib/demo-seed");
          await ensureDemoSeed();

          const { prisma } = await import("@/lib/db");
          const user = await prisma.user.findFirst({
            where: targetEmail ? { email: targetEmail } : { role: targetRole! },
            include: { organization: { select: { id: true, slug: true } } },
          });

          if (!user || user.status !== "ACTIVE") {
            return null;
          }

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            organizationId: user.organizationId,
            organizationSlug: user.organization?.slug ?? null,
            tokenVersion: user.tokenVersion ?? 0,
          };
        }

        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = credentials.email as string;
        const isDemo =
          demoEnabled &&
          Boolean(process.env.DEMO_DOMAIN && email.endsWith(`@${process.env.DEMO_DOMAIN}`));

        // Shared IP + account throttling backed by PostgreSQL. Denied
        // attempts return null exactly like bad credentials, so neither
        // throttling state nor account existence is exposed.
        try {
          const ip = req ? getClientIpFromHeaders(req.headers) : "unknown";
          const verdict = await checkLoginAllowed({ ip, email });
          if (!verdict.allowed && !isDemo) {
            return null;
          }
        } catch {
          // Fail closed with a sanitized log: never leak throttle internals.
          logger.error("auth.login_throttle_error");
          if (!isDemo) return null;
        }

        const user = await validateCredentials(
          email,
          credentials.password as string
        );

        if (!user) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          organizationId: user.organizationId,
          organizationSlug: user.organizationSlug,
          tokenVersion: user.tokenVersion ?? 0,
        };
      },
    }),
  ],
  callbacks: {
    // First call after authorize(): persist the validated identity claims
    // into the signed JWT. Only the non-sensitive claims needed for RBAC
    // and tenancy travel here — never password hashes or secrets.
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.organizationId = user.organizationId;
        token.organizationSlug = user.organizationSlug;
        token.tokenVersion = user.tokenVersion ?? 0;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.organizationId = token.organizationId as string;
        session.user.organizationSlug = token.organizationSlug as string;
        session.user.tokenVersion =
          typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
      }
      return session;
    },
  },
  events: {
    async signIn() {
      // Identity and lastLoginAt are already recorded atomically during validateCredentials
    },
  },
  debug: process.env.NODE_ENV === "development",
};

export const { handlers, signIn, signOut, auth } = NextAuth(authConfig);