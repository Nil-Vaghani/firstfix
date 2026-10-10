import NextAuth, { DefaultSession } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { validateCredentials } from "@/lib/auth";
import { checkLoginAllowed } from "@/lib/login-throttle";
import { getClientIpFromHeaders } from "@/lib/rate-limit";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: string;
      organizationId: string;
      organizationSlug: string;
    };
  }

  interface User {
    role: string;
    organizationId: string;
    organizationSlug: string;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "database",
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
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = credentials.email as string;

        // Shared IP + account throttling backed by PostgreSQL. Denied
        // attempts return null exactly like bad credentials, so neither
        // throttling state nor account existence is exposed.
        try {
          const ip = req ? getClientIpFromHeaders(req.headers) : "unknown";
          const verdict = await checkLoginAllowed({ ip, email });
          if (!verdict.allowed) {
            return null;
          }
        } catch (error) {
          // Fail closed with a sanitized log: never leak throttle internals.
          console.error("[Auth] Login throttle error - denying attempt");
          return null;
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
        };
      },
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        session.user.role = user.role;
        session.user.organizationId = user.organizationId;
        session.user.organizationSlug = user.organizationSlug;
      }
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
    },
  },
  debug: process.env.NODE_ENV === "development",
});