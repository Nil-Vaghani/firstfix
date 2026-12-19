import { logger } from "./logger";
import { isProduction } from "./env";
import { brand } from "./brand";

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

const EMAIL_TIMEOUT_MS = 5000;
const EMAIL_MAX_RETRIES = 2;
const EMAIL_RETRY_BASE_MS = 250;

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getAppUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (isProduction()) {
    throw new Error("NEXT_PUBLIC_APP_URL is required in production to build email links");
  }
  return "http://localhost:3000";
}

class NonRetryableEmailError extends Error {}

export async function sendEmail(options: EmailOptions): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = brand.fromEmail;
  const mailpitUrl = process.env.MAILPIT_SMTP_URL?.trim();

  if (!apiKey) {
    if (!isProduction() && mailpitUrl) {
      try {
        const base = mailpitUrl.replace(/\/+$/, "");
        await fetch(`${base}/api/v1/send`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            From: { Email: fromEmail },
            To: [{ Email: options.to }],
            Subject: options.subject,
            HTML: options.html,
            Text: options.text ?? "",
          }),
          signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
        });
        return;
      } catch (mailpitErr) {
        logger.warn("email.mailpit_send_failed", { error: mailpitErr });
        return;
      }
    }
    logger.warn("email.resend_not_configured", {
      message: "[Email] RESEND_API_KEY not configured, skipping email send",
    });
    return;
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= EMAIL_MAX_RETRIES; attempt++) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text,
        }),
        signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
      });

      if (response.ok) {
        return;
      }

      const errorText = await response.text();
      const errMsg = `Email send failed (${response.status}): ${errorText}`;
      if (!isRetryableStatus(response.status)) {
        throw new NonRetryableEmailError(errMsg);
      }
      const err = new Error(errMsg);
      if (attempt === EMAIL_MAX_RETRIES) {
        throw err;
      }
      lastError = err;
    } catch (error) {
      if (error instanceof NonRetryableEmailError) {
        logger.error("email.send_failed", { error });
        throw error;
      }
      lastError = error;
      if (attempt === EMAIL_MAX_RETRIES) {
        logger.error("email.send_failed", { error });
        throw error;
      }
    }

    const backoffMs = EMAIL_RETRY_BASE_MS * 2 ** attempt;
    await new Promise((resolve) => setTimeout(resolve, backoffMs));
  }

  logger.error("email.send_failed", { error: lastError });
  throw lastError instanceof Error ? lastError : new Error("Email send failed");
}

export async function sendPasswordResetEmail(email: string, token: string, name?: string): Promise<void> {
  const appUrl = getAppUrl();
  const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const safeName = name ? escapeHtml(name) : null;

  const t = brand.emailTheme;
  const initial = brand.name.charAt(0).toUpperCase();

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: ${t.bodyText}; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: ${t.cardBg}; border-radius: 12px; padding: 32px;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 48px; height: 48px; background: ${brand.primaryColor}; border-radius: 12px; text-align: center; line-height: 48px;">
            <span style="color: ${t.buttonText}; font-size: 20px; font-weight: bold;">${initial}</span>
          </div>
          <h1 style="margin: 16px 0 0; color: ${t.headingText}; font-size: 24px;">${escapeHtml(brand.name)}</h1>
        </div>
        
        <p style="font-size: 16px; color: ${t.paragraphText};">${safeName ? `Hello ${safeName},` : "Hello,"}</p>
        
        <p style="font-size: 16px; color: ${t.paragraphText};">You requested a password reset for your ${escapeHtml(brand.name)} account. Click the button below to create a new password:</p>
        
        <div style="text-align: center; margin: 32px 0;">
          <a href="${resetUrl}" style="display: inline-block; background: ${brand.primaryColor}; color: ${t.buttonText}; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">Reset Password</a>
        </div>
        
        <p style="font-size: 14px; color: ${t.mutedText};">This link will expire in 1 hour. If you didn't request this, you can safely ignore this email.</p>
        
        <hr style="border: none; border-top: 1px solid ${t.divider}; margin: 24px 0;">
        
        <p style="font-size: 12px; color: ${t.footerText}; text-align: center;">${escapeHtml(brand.name)} — ${escapeHtml(brand.tagline)}</p>
      </div>
    </body>
    </html>
  `;

  const text = `
    Hello${name ? ` ${name}` : ","}
    
    You requested a password reset for your ${brand.name} account.
    
    Click the link below to create a new password:
    ${resetUrl}
    
    This link will expire in 1 hour. If you didn't request this, you can safely ignore this email.
    
    ${brand.name} — ${brand.tagline}
  `;

  await sendEmail({
    to: email,
    subject: `Reset your ${brand.name} password`,
    html,
    text,
  });
}

export async function sendVerificationEmail(email: string, token: string, name?: string): Promise<void> {
  const appUrl = getAppUrl();
  const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const safeName = name ? escapeHtml(name) : null;

  const t = brand.emailTheme;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: ${t.bodyText}; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: ${t.cardBg}; border-radius: 12px; padding: 32px;">
        <h1 style="margin: 0 0 16px; color: ${t.headingText}; font-size: 22px;">Verify your ${escapeHtml(brand.name)} email</h1>
        <p style="font-size: 16px; color: ${t.paragraphText};">${safeName ? `Hello ${safeName},` : "Hello,"}</p>
        <p style="font-size: 16px; color: ${t.paragraphText};">Please verify your email address to activate your ${escapeHtml(brand.name)} account:</p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${verifyUrl}" style="display: inline-block; background: ${brand.primaryColor}; color: ${t.buttonText}; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">Verify Email</a>
        </div>
        <p style="font-size: 14px; color: ${t.mutedText};">This link will expire in 24 hours. If you didn't create an account, you can safely ignore this email.</p>
      </div>
    </body>
    </html>
  `;

  const text = `Hello${name ? ` ${name}` : ","}\n\nVerify your ${brand.name} email address:\n${verifyUrl}\n\nThis link expires in 24 hours.`;

  await sendEmail({
    to: email,
    subject: `Verify your ${brand.name} email`,
    html,
    text,
  });
}
