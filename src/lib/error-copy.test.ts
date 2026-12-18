/**
 * Phase C regression tests: route-aware error copy.
 * Pins that `/install*` renders German while `/ops` (and everything else)
 * renders English — without a global language switch.
 */

import { errorLangForPath, errorCopyForPath } from "./error-copy";

describe("errorLangForPath", () => {
  it.each([
    ["/install", "en"],
    ["/install/abc-123", "en"],
    ["/ops", "en"],
    ["/ops/jobs/abc-123", "en"],
    ["/", "en"],
    ["/login", "en"],
  ] as const)("maps %s to %s", (path, lang) => {
    expect(errorLangForPath(path)).toBe(lang);
  });

  it("defaults to English for missing paths", () => {
    expect(errorLangForPath(null)).toBe("en");
    expect(errorLangForPath(undefined)).toBe("en");
    expect(errorLangForPath("")).toBe("en");
  });

  it("does not match lookalike prefixes", () => {
    expect(errorLangForPath("/installer")).toBe("en");
    expect(errorLangForPath("/installation")).toBe("en");
  });
});

describe("errorCopyForPath", () => {
  it("is English outside the installer", () => {
    const copy = errorCopyForPath("/ops");
    expect(copy.title).toBe("Something went wrong");
    expect(copy.reload).toBe("Reload page");
    expect(copy.back).toBe("Go back");
  });

  it("is English inside the installer", () => {
    const copy = errorCopyForPath("/install/job-1");
    expect(copy.title).toBe("Something went wrong");
    expect(copy.reload).toBe("Reload page");
    expect(copy.back).toBe("Go back");
  });

  it("renders German error copy when NEXT_PUBLIC_LOCALE=de", () => {
    const copy = errorCopyForPath("/install/job-1", { NEXT_PUBLIC_LOCALE: "de" });
    expect(copy.title).toBe("Ein Fehler ist aufgetreten");
    expect(copy.reload).toBe("Seite neu laden");
    expect(copy.back).toBe("Zurück");
  });
});
