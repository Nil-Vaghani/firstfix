/**
 * Regression tests: the shared shell exposes a real sign-out control.
 *
 * The `logoutAction` server mechanism is pinned in
 * `src/app/auth-actions-security.test.ts` (CSRF-checked row delete + cookie
 * clear). These tests pin the UI half without a DOM harness (no new test
 * dependencies): the header renders an accessible button labeled from the
 * route copy and wires it through `ensureCsrfToken` → `logoutAction` →
 * `/login` navigation, so sign-out cannot be faked by a bare redirect.
 */
import * as fs from "fs";
import * as path from "path";
import { shellCopyForPath } from "@/lib/shell-copy";

const shellSource = fs.readFileSync(path.join(__dirname, "Shell.tsx"), "utf8");

describe("shell logout copy", () => {
  it("labels sign-out consistently as Logout", () => {
    expect(shellCopyForPath("/ops").logout).toBe("Logout");
    expect(shellCopyForPath("/install/job-1").logout).toBe("Logout");
  });
});

describe("Shell header logout wiring", () => {
  it("renders an accessible logout button from the route copy", () => {
    expect(shellSource).toContain("{copy.logout}");
    expect(shellSource).toContain("<button");
    expect(shellSource).toContain('type="button"');
    expect(shellSource).toContain("aria-label={label}");
  });

  it("signs out through the CSRF-checked server action, not a bare link", () => {
    expect(shellSource).toContain("ensureCsrfToken");
    expect(shellSource).toContain("logoutAction(csrfToken)");
    // A plain link to /login would fake logout; the button must call the
    // action and only navigate on success.
    expect(shellSource).not.toContain('href="/login"');
    expect(shellSource).toContain('router.push("/login")');
    expect(shellSource).toContain("router.refresh()");
  });

  it("never claims a logged-out state on failure", () => {
    expect(shellSource).toContain('role="alert"');
    // Navigation happens inside the success branch only.
    const onLogout = shellSource.slice(shellSource.indexOf("function onLogout"));
    expect(onLogout).toMatch(/if \(res\.success\)[\s\S]*router\.push\("\/login"\)/);
  });

  it("keeps the header within narrow viewports (no horizontal overflow)", () => {
    // Regression for CI E2E `no horizontal overflow` at 360px: the third
    // nav item must wrap instead of pushing the document wider.
    expect(shellSource).toContain("flex-wrap items-center justify-between");
    expect(shellSource).toContain("flex flex-wrap items-center justify-end");
  });
});
