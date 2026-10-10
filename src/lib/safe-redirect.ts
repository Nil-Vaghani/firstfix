/**
 * Same-origin redirect validation for post-login `callbackUrl` values.
 * An unsanitized callback URL lets a crafted login link bounce a freshly
 * authenticated user to an attacker site (phishing in an authenticated
 * context). Only absolute paths on this origin are allowed.
 */
export function resolveCallbackUrl(raw: string | null | undefined, fallback = "/"): string {
  if (!raw) return fallback;
  // Must be an absolute path: leading "/" but not protocol-relative "//"
  // or backslash-escaped "/\" (normalized to "/" by some browsers).
  if (!raw.startsWith("/")) return fallback;
  const second = raw.charAt(1);
  if (second === "/" || second === "\\") return fallback;
  // Reject embedded scheme attempts and control characters.
  if (raw.includes("://") || /[\r\n\t\x00-\x1f\x7f]/.test(raw)) return fallback;
  return raw;
}
