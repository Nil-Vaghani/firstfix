interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(options: EmailOptions): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.FROM_EMAIL || "FirstFix <noreply@firstfix.app>";

  if (!apiKey) {
    console.warn("[Email] RESEND_API_KEY not configured, skipping email send");
    return;
  }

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
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Email send failed: ${error}`);
    }
  } catch (error) {
    console.error("[Email] Failed to send email:", error);
    throw error;
  }
}

export async function sendPasswordResetEmail(email: string, token: string, name?: string): Promise<void> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const resetUrl = `${appUrl}/reset-password?token=${token}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8fafc; border-radius: 12px; padding: 32px;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 48px; height: 48px; background: #10b981; border-radius: 12px; text-align: center; line-height: 48px;">
            <span style="color: white; font-size: 20px; font-weight: bold;">F</span>
          </div>
          <h1 style="margin: 16px 0 0; color: #111827; font-size: 24px;">FirstFix</h1>
        </div>
        
        <p style="font-size: 16px; color: #374151;">${name ? `Hello ${name},` : "Hello,"}</p>
        
        <p style="font-size: 16px; color: #374151;">You requested a password reset for your FirstFix account. Click the button below to create a new password:</p>
        
        <div style="text-align: center; margin: 32px 0;">
          <a href="${resetUrl}" style="display: inline-block; background: #10b981; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">Reset Password</a>
        </div>
        
        <p style="font-size: 14px; color: #6b7280;">This link will expire in 1 hour. If you didn't request this, you can safely ignore this email.</p>
        
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        
        <p style="font-size: 12px; color: #9ca3af; text-align: center;">FirstFix — Contractor Quality Management</p>
      </div>
    </body>
    </html>
  `;

  const text = `
    Hello${name ? ` ${name}` : ","}
    
    You requested a password reset for your FirstFix account.
    
    Click the link below to create a new password:
    ${resetUrl}
    
    This link will expire in 1 hour. If you didn't request this, you can safely ignore this email.
    
    FirstFix — Contractor Quality Management
  `;

  await sendEmail({
    to: email,
    subject: "Reset your FirstFix password",
    html,
    text,
  });
}

export async function sendVerificationEmail(email: string, token: string, name?: string): Promise<void> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verifyUrl = `${appUrl}/verify-email?token=${token}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8fafc; border-radius: 12px; padding: 32px;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 48px; height: 48px; background: #10b981; border-radius: 12px; text-align: center; line-height: 48px;">
            <span style="color: white; font-size: 20px; font-weight: bold;">F</span>
          </div>
          <h1 style="margin: 16px 0 0; color: #111827; font-size: 24px;">FirstFix</h1>
        </div>
        
        <p style="font-size: 16px; color: #374151;">${name ? `Hello ${name},` : "Hello,"}</p>
        
        <p style="font-size: 16px; color: #374151;">Welcome to FirstFix! Please verify your email address by clicking the button below:</p>
        
        <div style="text-align: center; margin: 32px 0;">
          <a href="${verifyUrl}" style="display: inline-block; background: #10b981; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">Verify Email</a>
        </div>
        
        <p style="font-size: 14px; color: #6b7280;">If you didn't create this account, you can safely ignore this email.</p>
        
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        
        <p style="font-size: 12px; color: #9ca3af; text-align: center;">FirstFix — Contractor Quality Management</p>
      </div>
    </body>
    </html>
  `;

  const text = `
    Hello${name ? ` ${name}` : ","}
    
    Welcome to FirstFix! Please verify your email address by clicking the link below:
    ${verifyUrl}
    
    If you didn't create this account, you can safely ignore this email.
    
    FirstFix — Contractor Quality Management
  `;

  await sendEmail({
    to: email,
    subject: "Verify your FirstFix account",
    html,
    text,
  });
}