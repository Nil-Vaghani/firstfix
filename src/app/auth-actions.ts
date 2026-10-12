"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { validateCredentials, createSession, setSessionCookie, clearSessionCookie, registerUser } from "@/lib/auth";
import { checkLoginAllowed } from "@/lib/login-throttle";
import { getClientIpFromHeaders } from "@/lib/rate-limit";
import { validatePasswordStrength } from "@/lib/password";
import { ActionResult, errorResult, successResult, ValidationError } from "@/lib/errors";
import { verifyCsrfAction } from "@/lib/csrf";
import { reportError } from "@/lib/monitoring";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional(),
});

const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(10, "Password must be at least 10 characters"),
  confirmPassword: z.string(),
  name: z.string().min(1, "Name is required").max(100).optional(),
  organizationName: z.string().min(1, "Organization name is required").max(100),
  organizationSlug: z.string().min(2, "Slug must be at least 2 characters").max(50).regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type RedirectResult = { redirectTo: string };
type MessageResult = { message: string };

export async function loginAction(formData: FormData): Promise<ActionResult<RedirectResult>> {
  try {
    const rawData = {
      email: formData.get("email") as string,
      password: formData.get("password") as string,
      rememberMe: formData.get("rememberMe") === "on",
    };

    const validated = loginSchema.parse(rawData);

    // Shared IP + account throttling (fail-closed). Denials use the generic
    // credential message so throttling state is never exposed.
    try {
      const headerList = await headers();
      const verdict = await checkLoginAllowed({
        ip: getClientIpFromHeaders(headerList),
        email: validated.email,
      });
      if (!verdict.allowed) {
        return errorResult(new ValidationError("Invalid email or password"));
      }
    } catch {
      return errorResult(new ValidationError("Invalid email or password"));
    }

    const user = await validateCredentials(validated.email, validated.password);
    if (!user) {
      return errorResult(new ValidationError("Invalid email or password"));
    }

    const sessionToken = await createSession(user.id, validated.rememberMe);
    await setSessionCookie(sessionToken, validated.rememberMe);

    revalidatePath("/");
    return successResult<RedirectResult>({ redirectTo: "/" });
  } catch (error) {
    reportError(error, { action: "loginAction" });
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      const message = issue?.message || "Validation failed";
      return errorResult(new ValidationError(message));
    }
    if (error instanceof Error) {
      return errorResult(new Error(error.message));
    }
    return errorResult(new Error("Login failed"));
  }
}

export async function logoutAction(csrfToken: string): Promise<ActionResult<RedirectResult>> {
  try {
    // CSRF: sign-out destroys the session, so the double-submit token is
    // required exactly like any other cookie-authenticated mutation. A
    // cross-origin attacker cannot read the cookie value and therefore
    // cannot forge a sign-out.
    if (!(await verifyCsrfAction(csrfToken))) {
      return errorResult(new Error("Invalid CSRF token"));
    }

    const cookieStore = await import("next/headers").then((m) => m.cookies());
    const sessionToken = cookieStore.get("firstfix_session")?.value;

    if (sessionToken) {
      const { prisma } = await import("@/lib/db");
      await prisma.session.deleteMany({ where: { sessionToken } });
    }

    await clearSessionCookie();

    // //// Invalidate the Auth.js JWT session cookie as well.
    // Auth.js uses a signed JWT cookie (typically "next-auth.session-token")
    // to persist the session across requests. Deleting the firstfix_session
    // row alone does not revoke this cookie; an attacker with a valid JWT
    // could continue making authenticated requests even after UI logout.
    // Best-effort: set the Auth.js session cookie to maxAge=0 so the
    // client discards it. If the deployment uses a custom cookie name
    // (e.g. __Secure-next-auth.session-token), this set-cookie is harmless
    // (it overwrites the named key only when it matches). This ensures
    // logout is effective even though the firstfix_session cookie is
    // separate from the Auth.js JWT session.
    try {
      const authCookieStore = await import("next/headers").then((m) => m.cookies());
      authCookieStore.set("next-auth.session-token", "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict" as const,
        maxAge: 0,
        path: "/",
      });
    } catch {
      // Best-effort only: never fail logout because of session cookie cleanup.
    }

    revalidatePath("/");
    return successResult<RedirectResult>({ redirectTo: "/login" });
  } catch (error) {
    reportError(error, { action: "logoutAction" });
    return errorResult(new Error("Logout failed"));
  }
}

export async function registerAction(formData: FormData): Promise<ActionResult<RedirectResult>> {
  try {
    const rawData = {
      email: formData.get("email") as string,
      password: formData.get("password") as string,
      confirmPassword: formData.get("confirmPassword") as string,
      name: formData.get("name") as string,
      organizationName: formData.get("organizationName") as string,
      organizationSlug: formData.get("organizationSlug") as string,
    };

    const validated = registerSchema.parse(rawData);

    const passwordValidation = validatePasswordStrength(validated.password);
    if (!passwordValidation.valid) {
      return errorResult(new ValidationError(passwordValidation.errors.join(". ")));
    }

    const user = await registerUser({
      email: validated.email,
      password: validated.password,
      name: validated.name,
      organizationName: validated.organizationName,
      organizationSlug: validated.organizationSlug,
      role: "ORG_ADMIN",
    });

    const sessionToken = await createSession(user.id, false);
    await setSessionCookie(sessionToken, false);

    revalidatePath("/");
    return successResult<RedirectResult>({ redirectTo: "/" });
  } catch (error) {
    reportError(error, { action: "registerAction" });
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      const message = issue?.message || "Validation failed";
      return errorResult(new ValidationError(message));
    }
    if (error instanceof Error) {
      return errorResult(new Error(error.message));
    }
    return errorResult(new Error("Registration failed"));
  }
}

export async function requestPasswordResetAction(formData: FormData): Promise<ActionResult<MessageResult>> {
  try {
    const email = formData.get("email") as string;
    const emailSchema = z.string().email("Invalid email address");
    emailSchema.parse(email);

    const { prisma } = await import("@/lib/db");
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return successResult<MessageResult>({ message: "If the email exists, a reset link has been sent" });
    }

    const resetToken = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.verificationToken.create({
      data: {
        identifier: email,
        token: resetToken,
        expires: expiresAt,
      },
    });

    const { sendPasswordResetEmail } = await import("@/lib/email");
    await sendPasswordResetEmail(user.email, resetToken, user.name || undefined);

    return successResult<MessageResult>({ message: "If the email exists, a reset link has been sent" });
  } catch (error) {
    reportError(error, { action: "requestPasswordResetAction" });
    return errorResult(new Error("Failed to process request"));
  }
}

export async function resetPasswordAction(formData: FormData): Promise<ActionResult<RedirectResult>> {
  try {
    const rawData = {
      token: formData.get("token") as string,
      password: formData.get("password") as string,
      confirmPassword: formData.get("confirmPassword") as string,
    };

    const schema = z.object({
      token: z.string().min(1, "Token is required"),
      password: z.string().min(10, "Password must be at least 10 characters"),
      confirmPassword: z.string(),
    }).refine((data) => data.password === data.confirmPassword, {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    });

    const validated = schema.parse(rawData);

    const passwordValidation = validatePasswordStrength(validated.password);
    if (!passwordValidation.valid) {
      return errorResult(new ValidationError(passwordValidation.errors.join(". ")));
    }

    const { prisma } = await import("@/lib/db");
    const verificationToken = await prisma.verificationToken.findUnique({
      where: { token: validated.token },
    });

    if (!verificationToken || verificationToken.expires < new Date()) {
      return errorResult(new ValidationError("Invalid or expired reset token"));
    }

    const user = await prisma.user.findUnique({
      where: { email: verificationToken.identifier },
    });

    if (!user) {
      return errorResult(new ValidationError("Invalid reset token"));
    }

    const { hashPassword } = await import("@/lib/password");
    const passwordHash = await hashPassword(validated.password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
      prisma.verificationToken.delete({ where: { token: validated.token } }),
      prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);

    revalidatePath("/login");
    return successResult<RedirectResult>({ redirectTo: "/login?reset=success" });
  } catch (error) {
    reportError(error, { action: "resetPasswordAction" });
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      const message = issue?.message || "Validation failed";
      return errorResult(new ValidationError(message));
    }
    if (error instanceof Error) {
      return errorResult(new Error(error.message));
    }
    return errorResult(new Error("Password reset failed"));
  }
}