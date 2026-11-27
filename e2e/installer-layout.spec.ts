/**
 * Phase 6.27 — automated real-browser verification for the installer layout.
 *
 * What it proves (with measured DOM geometry, not screenshots):
 * - Mobile/tablet (<lg): the completion panel ("Prüfpunkte erfüllt") is
 *   normal-flow content after all checks; nothing pins it to the viewport;
 *   panel and check cards never overlap at any scroll position.
 * - Desktop (>=lg): checklist in column 1, blocker/progress sidebar in
 *   column 2 with sticky positioning that survives scrolling.
 *
 * Safety: read-only browsing only. The spec never edits check values, never
 * uploads photos, never toggles booleans, and never submits a job. Exactly
 * one login is performed per run (session reused via storage state).
 *
 * Required env: E2E_BASE_URL (default http://localhost:3000),
 * E2E_INSTALLER_EMAIL, E2E_INSTALLER_PASSWORD. Optional: E2E_JOB_NUMBER
 * (default PNZ-BE-1013), VERCEL_AUTOMATION_BYPASS_SECRET (Phase 6.29: sent
 * as `x-vercel-protection-bypass` strictly to the E2E_BASE_URL origin only,
 * never to any other host).
 *
 * Fixture note: the default job is the deterministic seeded INSTALL job
 * (ASSIGNED to the demo installer) rather than PNZ-MA-1012, because its
 * three photo checks each render the tall German R2-disabled warning block,
 * giving the tallest rendered checklist of the seeded demo jobs. That extra
 * content height is required for the desktop sticky sidebar to have an
 * attainable engagement window (PNZ-MA-1012's page scrolls only ~160px at
 * 1280x900, so sticky can never engage there — a content-height limitation,
 * not a layout defect). Selection only; the test stays read-only and no
 * seed or database content is changed. Override via E2E_JOB_NUMBER.
 */
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const BASE_URL = process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const EMAIL = process.env.E2E_INSTALLER_EMAIL ?? "";
const PASSWORD = process.env.E2E_INSTALLER_PASSWORD ?? "";
const BYPASS_SECRET = process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? "";
const PREVIEW_ORIGIN = new URL(BASE_URL).origin;
const JOB_NUMBER = process.env.E2E_JOB_NUMBER ?? "FF-SE-1013";
const STATE_PATH = path.join(
  process.env.E2E_STATE_DIR ?? os.tmpdir(),
  "firstfix-e2e-state.json"
);

type Rect = { x: number; y: number; width: number; height: number };

function redactSecrets(text: string): string {
  let out = text;
  for (const secret of [PASSWORD, BYPASS_SECRET]) {
    if (secret) out = out.split(secret).join("[REDACTED]");
  }
  // Mask cookie/session token values in captured logs.
  out = out.replace(
    /((?:authjs|next-auth|__Secure-|__Host-)[\w.-]*[=:])([^;\s"']+)/gi,
    "$1[REDACTED]"
  );
  return out;
}

async function collectDiagnostics(page: Page, extra: Record<string, unknown>) {
  const data = await page.evaluate(() => {
    const rectOf = (el: Element | null): Rect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    const panel = document
      .querySelector('[role="progressbar"]')
      ?.closest("div.rounded-2xl, div.rounded-xl");
    const chain: { tag: string; cls: string; position: string }[] = [];
    let el: Element | null = panel ?? null;
    while (el && el !== document.body) {
      chain.push({
        tag: el.tagName,
        cls: (el as HTMLElement).className?.toString?.().slice(0, 120) ?? "",
        position: getComputedStyle(el).position,
      });
      el = el.parentElement;
    }
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      scrollY: window.scrollY,
      docScrollHeight: document.documentElement.scrollHeight,
      panelViewportRect: rectOf(panel ?? null),
      panelDocumentTop:
        panel != null ? panel.getBoundingClientRect().top + window.scrollY : null,
      positionChain: chain,
      checkCount: document.querySelectorAll('li[id^="check-"]').length,
      horizontalOverflow:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    };
  });
  const payload = { ...data, ...extra };
  await test.info().attach("diagnostics.json", {
    body: redactSecrets(JSON.stringify(payload, null, 2)),
    contentType: "application/json",
  });
  await test.info().attach("failure.png", {
    body: await page.screenshot({ fullPage: false }),
    contentType: "image/png",
  });
  return payload;
}

/**
 * Phase 6.29 — attach the Vercel Protection Bypass for Automation secret
 * strictly to requests whose origin is exactly E2E_BASE_URL. Any request to
 * another origin (R2 assets, vercel.com, GitHub, …) continues unmodified, so
 * the secret can never leak to a third party. The secret lives only in
 * process.env and is never logged (see redactSecrets).
 */
async function applyBypassScope(context: BrowserContext): Promise<void> {
  if (!BYPASS_SECRET) return;
  await context.route("**/*", async (route) => {
    const req = route.request();
    if (new URL(req.url()).origin === PREVIEW_ORIGIN) {
      await route.continue({
        headers: {
          ...req.headers(),
          "x-vercel-protection-bypass": BYPASS_SECRET,
          "x-vercel-set-bypass-cookie": "true",
        },
      });
    } else {
      await route.continue();
    }
  });
}

function watchNetwork(page: Page) {  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(redactSecrets(msg.text()));
  });
  page.on("requestfailed", (req) =>
    failedRequests.push(
      redactSecrets(`${req.method()} ${req.url()} :: ${req.failure()?.errorText}`)
    )
  );
  return { consoleErrors, failedRequests };
}

test.describe.configure({ mode: "serial" });
test.describe("installer layout (real browser geometry)", () => {
  test.beforeAll(async ({ browser }) => {
    if (!EMAIL || !PASSWORD) {
      throw new Error(
        "Missing E2E_INSTALLER_EMAIL / E2E_INSTALLER_PASSWORD environment variables. " +
          "Credentials must come from the environment, never from source files."
      );
    }
    const context = await browser.newContext({ baseURL: BASE_URL });
    // Same-origin bypass only (no-op unless VERCEL_AUTOMATION_BYPASS_SECRET set).
    await applyBypassScope(context);
    const page = await context.newPage();
    const net = watchNetwork(page);
    await page.goto("/login?callbackUrl=/install", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.getByLabel("Email address").fill(EMAIL);
    // Password value is never logged; fill does not print it.
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
      timeout: 30_000,
    }).catch(async () => {
      const loginSnapshot = {
        url: page.url(),
        title: await page.title().catch(() => ""),
        bodyText: (await page.locator("body").innerText().catch(() => "")).slice(0, 2500),
        consoleErrors: net.consoleErrors,
        failedRequests: net.failedRequests,
      };
      console.error(
        "E2E_LOGIN_DIAGNOSTICS\\n" +
          redactSecrets(JSON.stringify(loginSnapshot, null, 2))
      );
      await collectDiagnostics(page, {
        stage: "login",
        consoleErrors: net.consoleErrors,
        failedRequests: net.failedRequests,
      });
      await context.close();
      throw new Error(
        "BLOCKED: installer login did not complete (invalid credentials, " +
          "unseeded database, or server unavailable). See diagnostics attachment."
      );
    });
    await page.context().storageState({ path: STATE_PATH });
    await context.close();
  });

  test.afterAll(async () => {
    try {
      fs.unlinkSync(STATE_PATH);
    } catch {
      /* best effort cleanup of the temp session file */
    }
  });

  async function openJobDetail(page: Page, viewport: { width: number; height: number }) {
    const net = watchNetwork(page);
    await page.goto("/install", { waitUntil: "domcontentloaded" });
    const jobLink = page.getByRole("link", { name: new RegExp(JOB_NUMBER) }).first();
    await expect(jobLink, `job ${JOB_NUMBER} listed on /install`).toBeVisible({
      timeout: 30_000,
    });
    const href = await jobLink.getAttribute("href");
    if (href) {
      await page.goto(href, { waitUntil: "domcontentloaded" });
    } else {
      await jobLink.click();
      await page.waitForURL(/\/install\/.+/, { timeout: 30_000 });
    }
    await expect(page.getByText("Checks completed").first()).toBeVisible({
      timeout: 30_000,
    });
    const checkCount = await page.locator('li[id^="check-"]').count();
    if (checkCount === 0) {
      await collectDiagnostics(page, {
        stage: "open-job",
        viewport,
        consoleErrors: net.consoleErrors,
        failedRequests: net.failedRequests,
      });
      throw new Error("BLOCKED: job detail has no check cards to measure.");
    }
    return net;
  }

  async function assertNoPanelOverlap(
    page: Page,
    viewport: { width: number; height: number },
    stage: string
  ) {
    const result = await page.evaluate(() => {
      const rectOf = (el: Element): Rect => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      };
      const panel = document
        .querySelector('[role="progressbar"]')
        ?.closest("div.rounded-2xl, div.rounded-xl") as HTMLElement | null;
      if (!panel)
        return {
          ok: false as const,
          reason: "panel-not-found",
          panelRect: null,
          overlaps: [] as string[],
          panelDocumentTop: 0,
          panelViewportTop: 0,
          scrollY: window.scrollY,
        };
      const panelRect = rectOf(panel);
      const overlaps: string[] = [];
      document.querySelectorAll('li[id^="check-"]').forEach((li) => {
        const r = rectOf(li);
        const hit =
          r.x < panelRect.x + panelRect.width &&
          r.x + r.width > panelRect.x &&
          r.y < panelRect.y + panelRect.height &&
          r.y + r.height > panelRect.y;
        if (hit) overlaps.push(li.id);
      });
      return {
        ok: overlaps.length === 0 as const,
        reason: overlaps.length ? "overlap" : "clean",
        panelRect,
        overlaps,
        panelDocumentTop: panelRect.y + window.scrollY,
        panelViewportTop: panelRect.y,
        scrollY: window.scrollY,
      };
    });
    if (!result.ok) {
      await collectDiagnostics(page, { stage, viewport, ...result });
      throw new Error(
        `FAIL: progress panel overlaps checks at ${stage} (viewport ${viewport.width}x${viewport.height}): ${result.overlaps.join(", ")}`
      );
    }
    return result;
  }

  for (const viewport of [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
  ]) {
    test(`mobile flow has no panel overlap at ${viewport.width}x${viewport.height}`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        baseURL: BASE_URL,
        viewport,
        storageState: STATE_PATH,
      });
      await applyBypassScope(context);
      const page = await context.newPage();
      try {
        const net = await openJobDetail(page, viewport);

        // 1. No ancestor may pin the panel to the viewport below lg.
        const positions: string[] = await page.evaluate(() => {
          const panel = document
            .querySelector('[role="progressbar"]')
            ?.closest("div.rounded-2xl, div.rounded-xl") ?? null;
          const out: string[] = [];
          let el: Element | null = panel;
          while (el && el !== document.body) {
            out.push(getComputedStyle(el).position);
            el = el.parentElement;
          }
          return out;
        });
        const pinned = positions.filter(
          (p) => p === "sticky" || p === "fixed"
        );
        if (pinned.length > 0) {
          await collectDiagnostics(page, {
            stage: "ancestor-position",
            viewport,
            positions,
            consoleErrors: net.consoleErrors,
            failedRequests: net.failedRequests,
          });
          throw new Error(
            `FAIL: progress panel (or ancestor) uses pinned positioning below lg: [${positions.join(" > ")}]`
          );
        }

        // 2. Normal-flow proof at top/middle/bottom. For an element in
        // normal document flow the DOCUMENT-top (rect.top + scrollY) stays
        // constant while the VIEWPORT-top (rect.top) moves with scrolling.
        // A viewport-pinned panel shows the opposite pattern, so the old
        // "document-top must change" assertion was inverted and is replaced
        // by the stability check below (the 6.29 failure with set size 1
        // was in fact already evidence of normal flow).
        const docTops: number[] = [];
        const viewTops: number[] = [];
        const scrolledY: number[] = [];
        for (const stage of ["top", "middle", "bottom"] as const) {
          await page.evaluate((s) => {
            const max = document.documentElement.scrollHeight - window.innerHeight;
            const y = s === "top" ? 0 : s === "middle" ? max / 2 : max;
            window.scrollTo(0, Math.max(0, y));
          }, stage);
          await page.waitForTimeout(250);
          const r = await assertNoPanelOverlap(page, viewport, stage);
          docTops.push(r.panelDocumentTop);
          viewTops.push(r.panelViewportTop);
          scrolledY.push(r.scrollY);
        }
        const docSpread = Math.max(...docTops) - Math.min(...docTops);
        expect(
          docSpread,
          `panel document-top stable across scrolls (normal flow, ≤2px), got [${docTops.map((t) => t.toFixed(1)).join(", ")}]`
        ).toBeLessThanOrEqual(2);
        const scrollRange = Math.max(...scrolledY) - Math.min(...scrolledY);
        if (scrollRange > 50) {
          expect(
            new Set(viewTops.map((t) => Math.round(t))).size,
            `panel viewport-top moves with scroll (not pinned), got [${viewTops.map((t) => t.toFixed(1)).join(", ")}]`
          ).toBeGreaterThan(1);
        }

        // 3. Required controls reachable: blocker click brings check into view, uncovered.
        const blockerBtn = page
          .getByRole("button")
          .filter({ hasText: /Pflicht|Foto|Wert|Bestätigung/i })
          .first();
        if ((await blockerBtn.count()) > 0) {
          await blockerBtn.click();
          await page.waitForTimeout(600);
          const cover = await page.evaluate(() => {
            const focused = document.activeElement as HTMLElement | null;
            const li = focused?.closest('li[id^="check-"]') as HTMLElement | null;
            if (!li) return { ok: false, reason: "no-focused-check" };
            const r = li.getBoundingClientRect();
            const inView = r.top >= 0 && r.bottom <= window.innerHeight + 1;
            const cx = r.left + Math.min(r.width - 1, Math.max(1, r.width / 2));
            const cy = Math.min(window.innerHeight - 1, Math.max(0, r.top + 40));
            const hit = document.elementFromPoint(cx, cy);
            return {
              ok: inView && !!hit && (li === hit || li.contains(hit)),
              reason: inView ? "covered" : "out-of-view",
              rect: { x: r.x, y: r.y, width: r.width, height: r.height },
            };
          });
          if (!cover.ok) {
            await collectDiagnostics(page, {
              stage: "blocker-navigation",
              viewport,
              cover,
              consoleErrors: net.consoleErrors,
              failedRequests: net.failedRequests,
            });
            throw new Error(
              `FAIL: blocker navigation target not visibly reachable (${cover.reason}).`
            );
          }
        }

        // 4. German R2-disabled warning visible; photo gate still incomplete.
        await expect(
          page.getByText("Photo upload is currently unavailable").first(),
          "R2-disabled warning visible"
        ).toBeVisible();
        const now = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
        const max = await page.locator('[role="progressbar"]').getAttribute("aria-valuemax");
        expect(
          Number(now) < Number(max),
          "required photo check remains incomplete (no submission possible)"
        ).toBe(true);

        // 5. No unintended horizontal overflow.
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(overflow, "no horizontal overflow").toBeLessThanOrEqual(1);
      } finally {
        await context.close();
      }
    });
  }

  /**
   * WHAT THIS TEST PROVES:
   * 1. Multi-column Desktop Grid: At desktop viewports (1280x720, lg breakpoint),
   *    the installer job layout splits into a 2-column CSS Grid:
   *    - Column 1: Primary checklist items (`ul` with `lg:col-start-1`).
   *    - Column 2: Sticky aside containing the progress indicator, readings summary,
   *      and submission gate (`div` with `lg:col-start-2 lg:sticky lg:top-4`).
   * 2. Sticky Positioning: Proves that the sidebar element computes to `position: sticky`,
   *    `top: 16px` (`top-4`), and `align-self: start` (`self-start`).
   * 3. Scroll Pinning: When the user scrolls vertically into the sticky engagement
   *    window (calculated from `naturalTop - 16px` to `parent.docBottom - sidebar.height - 16px`),
   *    the sidebar sticks at `viewportTop: 16px` (within 2px tolerance) instead of scrolling off-screen.
   * 4. Zero Obstruction: Proves that the sticky sidebar in column 2 never intersects
   *    or covers any check items (`li[id^="check-"]`) in column 1 at any point during scroll.
   * 5. No Horizontal Overflow: Verifies `scrollWidth - clientWidth <= 1px` across desktop scrolling.
   */
  test("desktop keeps sticky sidebar at 1280x720 without covering checks", async ({
    browser,
  }) => {
    const viewport = { width: 1280, height: 720 };
    const context = await browser.newContext({
      baseURL: BASE_URL,
      viewport,
      storageState: STATE_PATH,
    });
    await applyBypassScope(context);
    const page = await context.newPage();
    try {
      const net = await openJobDetail(page, viewport);

      type DesktopGeometry = {
        scrollY: number;
        scrollHeight: number;
        viewportH: number;
        maxScroll: number;
        sidebar: {
          found: boolean;
          position: string | null;
          topCss: string | null;
          gridColumn: string | null;
          naturalTop: number | null;
          viewportTop: number | null;
          height: number | null;
          rect: Rect | null;
        };
        parent: { rect: Rect | null; docTop: number | null; docBottom: number | null };
        listGridColumn: string | null;
        covering: string[];
        overflow: number;
      };

      async function measureDesktop(): Promise<DesktopGeometry> {
        return page.evaluate(() => {
          const rectOf = (el: Element): Rect => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, width: r.width, height: r.height };
          };
          const findSidebar = (): Element | null => {
            const bar = document.querySelector('[role="progressbar"]');
            let el: Element | null = bar;
            while (el && el !== document.body) {
              if (getComputedStyle(el).position === "sticky") return el;
              el = el.parentElement;
            }
            return null;
          };
          const sidebar = findSidebar();
          const parent = sidebar?.parentElement ?? null;
          const list = document.querySelector('ul[class*="lg:col-start-1"]');
          const sRect = sidebar ? rectOf(sidebar) : null;
          const pRect = parent ? rectOf(parent) : null;
          const scrollY = window.scrollY;
          const covering: string[] = [];
          if (sRect) {
            document.querySelectorAll('li[id^="check-"]').forEach((li) => {
              const q = rectOf(li);
              if (
                q.x < sRect.x + sRect.width &&
                q.x + q.width > sRect.x &&
                q.y < sRect.y + sRect.height &&
                q.y + q.height > sRect.y
              )
                covering.push(li.id);
            });
          }
          const scrollHeight = document.documentElement.scrollHeight;
          const viewportH = window.innerHeight;
          return {
            scrollY,
            scrollHeight,
            viewportH,
            maxScroll: Math.max(0, scrollHeight - viewportH),
            sidebar: {
              found: sidebar != null,
              position: sidebar ? getComputedStyle(sidebar).position : null,
              topCss: sidebar ? getComputedStyle(sidebar).top : null,
              gridColumn: sidebar ? getComputedStyle(sidebar).gridColumnStart : null,
              naturalTop: sRect ? sRect.y + scrollY : null,
              viewportTop: sRect ? sRect.y : null,
              height: sRect ? sRect.height : null,
              rect: sRect,
            },
            parent: {
              rect: pRect,
              docTop: pRect ? pRect.y + scrollY : null,
              docBottom: pRect ? pRect.y + pRect.height + scrollY : null,
            },
            listGridColumn: list ? getComputedStyle(list).gridColumnStart : null,
            covering,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
      }

      async function failDesktop(
        stage: string,
        message: string,
        geo: DesktopGeometry,
        net: { consoleErrors: string[]; failedRequests: string[] }
      ): Promise<never> {
        await collectDiagnostics(page, {
          stage,
          viewport,
          geometry: geo,
          consoleErrors: net.consoleErrors,
          failedRequests: net.failedRequests,
        });
        throw new Error(message);
      }

      // Baseline at the top: natural position, style, and column placement.
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(250);
      const top = await measureDesktop();
      expect(top.listGridColumn, "checklist in primary column").toBe("1");
      if (!top.sidebar.found) {
        await failDesktop("desktop-sticky", "FAIL: no sticky sidebar element found at desktop width.", top, net);
      }
      expect(top.sidebar.position, "sidebar uses sticky positioning").toBe("sticky");
      expect(top.sidebar.topCss, "sidebar pinned with top-4 (16px)").toBe("16px");
      expect(top.sidebar.gridColumn, "sidebar in secondary column").toBe("2");
      if (top.maxScroll < 50) {
        await failDesktop(
          "desktop-scroll-range",
          `BLOCKED: page does not scroll enough to test sticky (maxScroll=${top.maxScroll}).`,
          top,
          net
        );
      }

      // Engagement window from measured geometry: sticky engages once
      // scrollY passes (naturalTop - 16) and holds until the parent bottom
      // constrains it (parentBottomDoc - height - 16).
      const stickStart = (top.sidebar.naturalTop ?? 0) - 16;
      const stickEnd =
        (top.parent.docBottom ?? 0) - (top.sidebar.height ?? 0) - 16;
      const engageY = Math.min(
        Math.round((stickStart + stickEnd) / 2),
        top.maxScroll
      );
      if (!(engageY > stickStart + 10 && engageY < stickEnd - 10)) {
        await failDesktop(
          "desktop-engagement-window",
          `BLOCKED: no attainable scroll position inside the sticky engagement window ` +
            `(stickStart=${stickStart.toFixed(1)}, stickEnd=${stickEnd.toFixed(1)}, maxScroll=${top.maxScroll}).`,
          top,
          net
        );
      }

      // Scroll to the engagement position and verify the browser got there.
      await page.evaluate((y) => window.scrollTo(0, y), engageY);
      await page.waitForTimeout(300);
      const engaged = await measureDesktop();
      if (Math.abs(engaged.scrollY - engageY) > 2) {
        await failDesktop(
          "desktop-scroll-verify",
          `FAIL: browser did not reach the intended scroll position (target=${engageY}, achieved=${engaged.scrollY}).`,
          engaged,
          net
        );
      }
      if (
        engaged.sidebar.viewportTop == null ||
        Math.abs(engaged.sidebar.viewportTop - 16) > 2
      ) {
        await failDesktop(
          "desktop-sticky-engaged",
          `FAIL: sidebar not pinned at top-4 inside engagement window ` +
            `(viewportTop=${engaged.sidebar.viewportTop}, scrollY=${engaged.scrollY}).`,
          engaged,
          net
        );
      }

      // Near the bottom: parent constraint may unpin the sidebar, but it
      // must stay within the parent and cover nothing.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(300);
      const bottom = await measureDesktop();
      const sRect = bottom.sidebar.rect;
      const pRect = bottom.parent.rect;
      const contained =
        !!sRect &&
        !!pRect &&
        sRect.x >= pRect.x - 1 &&
        sRect.x + sRect.width <= pRect.x + pRect.width + 1 &&
        sRect.y >= pRect.y - 1 &&
        sRect.y + sRect.height <= pRect.y + pRect.height + 1;
      if (!contained) {
        await failDesktop(
          "desktop-containment",
          "FAIL: sidebar leaves its parent container near the bottom of the page.",
          bottom,
          net
        );
      }
      for (const [stage, geo] of [
        ["engaged", engaged],
        ["bottom", bottom],
      ] as const) {
        if (geo.covering.length > 0) {
          await failDesktop(
            `desktop-overlap-${stage}`,
            `FAIL: sidebar covers checklist content at ${stage}: ${geo.covering.join(", ")}.`,
            geo,
            net
          );
        }
        if (geo.overflow > 1) {
          await failDesktop(
            `desktop-overflow-${stage}`,
            `FAIL: unintended horizontal overflow at ${stage} (${geo.overflow}px).`,
            geo,
            net
          );
        }
      }
    } finally {
      await context.close();
    }
  });
});
