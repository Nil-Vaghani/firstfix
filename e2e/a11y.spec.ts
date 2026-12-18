import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const BASE_URL = process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

function attachCspAndErrorWatcher(page: Page) {
  const cspViolations: string[] = [];
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /content security policy|csp|refused to execute/i.test(msg.text())) {
      cspViolations.push(msg.text());
    }
  });
  return { cspViolations, pageErrors };
}

for (const route of ["/", "/login", "/register"]) {
  test(`axe-core WCAG 2.2 AA & zero CSP errors on ${route}`, async ({ page }) => {
    const { cspViolations, pageErrors } = attachCspAndErrorWatcher(page);
    await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded" });
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    const severe = results.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);
    expect(cspViolations, `CSP violations on ${route}`).toEqual([]);
    expect(pageErrors, `Page errors on ${route}`).toEqual([]);
  });
}

test.describe("authenticated WCAG 2.2 AA & CSP scans (/install, /ops)", () => {
  const email = process.env.E2E_OPS_EMAIL ?? process.env.E2E_INSTALLER_EMAIL ?? "";
  const password = process.env.E2E_OPS_PASSWORD ?? process.env.E2E_INSTALLER_PASSWORD ?? "";

  test.skip(!email || !password, "Requires E2E_INSTALLER_EMAIL/PASSWORD or E2E_OPS_EMAIL/PASSWORD");

  test("authenticated /install and /ops have no critical/serious axe violations or CSP errors", async ({ page }) => {
    const { cspViolations, pageErrors } = attachCspAndErrorWatcher(page);
    await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });

    const targets = process.env.E2E_OPS_EMAIL ? ["/install", "/ops"] : ["/install"];
    for (const route of targets) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      const severe = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(severe, `${route}: ${JSON.stringify(severe, null, 2)}`).toEqual([]);
    }
    expect(cspViolations, "CSP violations on authenticated routes").toEqual([]);
    expect(pageErrors, "Page errors on authenticated routes").toEqual([]);
  });
});
