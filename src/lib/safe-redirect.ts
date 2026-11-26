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

const OPS_ROLES = new Set(["OPS", "ORG_ADMIN", "SUPER_ADMIN"]);
const INSTALLER_ROLES = new Set(["INSTALLER", "SUBCONTRACTOR_MANAGER"]);

/**
 * Server-side role-aware post-login redirect.
 * Ignores any callbackUrl that the authenticated role cannot access.
 */
export function resolvePostLoginRedirect(
  role: string | null | undefined,
  rawCallbackUrl: string | null | undefined
): string {
  if (!role) return "/login";

  if (OPS_ROLES.has(role)) {
    const safe = resolveCallbackUrl(rawCallbackUrl, "/ops");
    if (safe === "/ops" || safe.startsWith("/ops/") || safe === "/install" || safe.startsWith("/install/")) {
      return safe;
    }
    return "/ops";
  }

  if (INSTALLER_ROLES.has(role)) {
    const safe = resolveCallbackUrl(rawCallbackUrl, "/install");
    if (safe === "/install" || safe.startsWith("/install/")) {
      return safe;
    }
    return "/install";
  }

  return "/login";
}
