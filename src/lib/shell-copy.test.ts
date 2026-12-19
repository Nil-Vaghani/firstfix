/**
 * Phase D regression tests: route-aware shared shell copy.
 * Pins English shell on ops/root/auth routes and German shell on
 * installer routes, plus nav active-state matching.
 */

import { shellLangForPath, shellCopyForPath, shellActiveForPath } from "./shell-copy";

describe("shellLangForPath", () => {
  it.each([
    ["/install", "en"],
    ["/install/abc-123", "en"],
    ["/ops", "en"],
    ["/ops/jobs/abc-123", "en"],
    ["/", "en"],
    ["/login", "en"],
  ] as const)("maps %s to %s", (path, lang) => {
    expect(shellLangForPath(path)).toBe(lang);
  });

  it("defaults to English for missing paths and lookalikes", () => {
    expect(shellLangForPath(null)).toBe("en");
    expect(shellLangForPath(undefined)).toBe("en");
    expect(shellLangForPath("/installer")).toBe("en");
  });
});

describe("shellCopyForPath", () => {
  it("keeps ops shell English with unchanged routes", () => {
    const copy = shellCopyForPath("/ops");
    expect(copy.opsLink).toBe("Ops dashboard");
    expect(copy.installLink).toBe("Installer app");
    expect(copy.logout).toBe("Logout");
    expect(copy.footer).toContain("Quality Gate");
  });

  it("renders installer shell English", () => {
    const copy = shellCopyForPath("/install/job-1");
    expect(copy.opsLink).toBe("Ops dashboard");
    expect(copy.installLink).toBe("Installer app");
    expect(copy.logout).toBe("Logout");
    expect(copy.footer).toContain("Quality Gate");
    expect(copy.navLabel).toBe("Primary");
  });

  it("renders German shell when NEXT_PUBLIC_LOCALE=de", () => {
    const copy = shellCopyForPath("/ops", { NEXT_PUBLIC_LOCALE: "de" });
    expect(copy.opsLink).toBe("Operations");
    expect(copy.installLink).toBe("Montage-App");
    expect(copy.logout).toBe("Abmelden");
  });
});

describe("shellActiveForPath", () => {
  it.each([
    ["/ops", "ops"],
    ["/ops/jobs/x", "ops"],
    ["/install", "install"],
    ["/install/x", "install"],
    ["/", null],
    ["/login", null],
    [null, null],
  ] as const)("maps %s to %s", (path, active) => {
    expect(shellActiveForPath(path)).toBe(active);
  });
});
