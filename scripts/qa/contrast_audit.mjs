import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const AXE_PATH = path.resolve("node_modules/axe-core/axe.min.js");
const axeSource = fs.readFileSync(AXE_PATH, "utf8");

// Test job IDs
const INSTALLER_JOB_ID = "cmwyrp2xe003dcj7g6wnbq135";
const OPS_JOB_ID = "cmwyrp2wd001acj7gyj2bxn7u";

const ROUTES = [
  { name: "/", path: "/", role: "anonymous" },
  { name: "/login", path: "/login", role: "anonymous" },
  { name: "/install", path: "/install", role: "installer" },
  { name: `/install/[id] (${INSTALLER_JOB_ID})`, path: `/install/${INSTALLER_JOB_ID}`, role: "installer" },
  { name: "/ops", path: "/ops", role: "ops" },
  { name: `/ops/jobs/[id] (${OPS_JOB_ID})`, path: `/ops/jobs/${OPS_JOB_ID}`, role: "ops" },
];


function sRGBtoLin(c) {
  c = c / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function getLuminance(r, g, b) {
  return 0.2126 * sRGBtoLin(r) + 0.7152 * sRGBtoLin(g) + 0.0722 * sRGBtoLin(b);
}

function getContrast(fg, bg) {
  // Composite fg over bg if fg has alpha < 1
  const a = fg.a !== undefined ? fg.a : 1;
  const compR = Math.round(fg.r * a + bg.r * (1 - a));
  const compG = Math.round(fg.g * a + bg.g * (1 - a));
  const compB = Math.round(fg.b * a + bg.b * (1 - a));

  const l1 = getLuminance(compR, compG, compB);
  const l2 = getLuminance(bg.r, bg.g, bg.b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

async function auditRoute(page, route) {
  await page.goto(`${BASE_URL}${route.path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);

  // 1. In-depth computed style audit
  const auditData = await page.evaluate(() => {
    function parseRgb(colorStr) {
      if (!colorStr) return null;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = colorStr;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return { r, g, b, a: a / 255 };
      } catch {
        return null;
      }
    }

    function getEffectiveBg(el) {
      let cur = el;
      const stack = [];
      while (cur && cur !== document.documentElement) {
        const bg = window.getComputedStyle(cur).backgroundColor;
        const parsed = parseRgb(bg);
        if (parsed && parsed.a > 0) {
          stack.push(parsed);
          if (parsed.a === 1) break;
        }
        cur = cur.parentElement;
      }
      // Composite from bottom (stack reversed) to top
      let compR = 255, compG = 255, compB = 255;
      for (let i = stack.length - 1; i >= 0; i--) {
        const layer = stack[i];
        compR = Math.round(layer.r * layer.a + compR * (1 - layer.a));
        compG = Math.round(layer.g * layer.a + compG * (1 - layer.a));
        compB = Math.round(layer.b * layer.a + compB * (1 - layer.a));
      }
      return { r: compR, g: compG, b: compB, a: 1 };
    }

    function isElementVisible(el) {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }

    // Identify candidate elements containing direct text
    const elements = Array.from(document.querySelectorAll("body *"));
    const textNodes = [];

    for (const el of elements) {
      // Exclusions:
      // 1. Disabled controls (WCAG 2.1 SC 1.4.3 exempts inactive UI components)
      if (
        el.hasAttribute("disabled") ||
        el.getAttribute("aria-disabled") === "true" ||
        el.closest("[disabled], [aria-disabled='true']")
      ) {
        continue;
      }

      // 2. Decorative elements / icons
      if (
        el.tagName.toLowerCase() === "svg" ||
        el.closest("svg") ||
        el.getAttribute("aria-hidden") === "true" ||
        el.tagName.toLowerCase() === "style" ||
        el.tagName.toLowerCase() === "script" ||
        el.tagName.toLowerCase() === "noscript"
      ) {
        continue;
      }

      // 3. Form input placeholder / hidden inputs
      if (el.tagName.toLowerCase() === "input" && el.type === "hidden") {
        continue;
      }

      // Check visibility
      if (!isElementVisible(el)) continue;

      // Extract direct text content
      let directText = "";
      for (const child of el.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          directText += child.textContent;
        }
      }
      directText = directText.trim().replace(/\s+/g, " ");

      if (!directText) continue;

      const style = window.getComputedStyle(el);
      const fg = parseRgb(style.color);
      if (!fg) continue;

      const bg = getEffectiveBg(el);

      // Selector builder
      let sel = el.tagName.toLowerCase();
      if (el.id) sel += `#${el.id}`;
      else if (el.className && typeof el.className === "string") {
        const firstCls = el.className.trim().split(/\s+/)[0];
        if (firstCls && !firstCls.includes(":")) sel += `.${firstCls}`;
      }

      textNodes.push({
        selector: sel,
        text: directText.length > 40 ? directText.slice(0, 37) + "..." : directText,
        fgRgb: `rgb(${fg.r}, ${fg.g}, ${fg.b})`,
        bgRgb: `rgb(${bg.r}, ${bg.g}, ${bg.b})`,
        fg,
        bg,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
      });
    }

    return textNodes;
  });

  // Calculate ratios
  const items = auditData.map((item) => {
    const ratio = getContrast(item.fg, item.bg);
    return {
      ...item,
      ratio: Number(ratio.toFixed(2)),
    };
  });

  // Sort by ratio ascending
  items.sort((a, b) => a.ratio - b.ratio);

  // 2. Axe-core color-contrast audit
  await page.evaluate(axeSource);
  const axeResults = await page.evaluate(async () => {
    // @ts-expect-error -- axe is injected into the page via axeSource above
    const results = await axe.run(document, {
      runOnly: {
        type: "rule",
        values: ["color-contrast"],
      },
    });
    return results.violations;
  });

  return {
    route: route.name,
    totalChecked: items.length,
    lowest10: items.slice(0, 10),
    below4_5: items.filter((x) => x.ratio < 4.5),
    axeViolations: axeResults,
  };
}

async function run() {
  const browser = await chromium.launch({ headless: true });

  console.log("================================================================================");
  console.log("WCAG 2.1 COLOR CONTRAST AUDIT & AXE-CORE VERIFICATION");
  console.log("================================================================================");
  console.log(`Base URL: ${BASE_URL}`);
  console.log("Exclusion criteria:");
  console.log("  1. Inactive / disabled UI controls ([disabled], [aria-disabled='true']) - WCAG 1.4.3 exemption");
  console.log("  2. Decorative SVG icons / [aria-hidden='true'] elements with no assistive text");
  console.log("  3. Non-rendered elements (display:none, visibility:hidden, opacity:0, 0x0 rect)");
  console.log("  4. Pure whitespace / empty nodes");
  console.log("================================================================================\n");

  // Sign in helper
  async function signIn(context, email, password) {
    const p = await context.newPage();
    await p.goto(`${BASE_URL}/login`);
    await p.waitForLoadState("networkidle");
    await p.getByLabel("Email address").fill(email);
    await p.getByLabel("Password").fill(password);
    await p.getByRole("button", { name: "Sign in" }).click();
    await p.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });
    await p.close();
  }

  // Create contexts for different roles
  const anonContext = await browser.newContext();
  const installerContext = await browser.newContext();
  const opsContext = await browser.newContext();

  console.log("Authenticating installer and ops sessions...");
  await signIn(installerContext, "installer@demo.firstfix.app", "DemoPass123!");
  await signIn(opsContext, "ops@demo.firstfix.app", "DemoPass123!");
  console.log("Sessions ready.\n");

  const allReports = [];

  for (const route of ROUTES) {
    let ctx = anonContext;
    if (route.role === "installer") ctx = installerContext;
    else if (route.role === "ops") ctx = opsContext;

    const page = await ctx.newPage();
    const result = await auditRoute(page, route);
    await page.close();
    allReports.push(result);

    console.log(`--------------------------------------------------------------------------------`);
    console.log(`Route: ${result.route}`);
    console.log(`Total visible text elements evaluated: ${result.totalChecked}`);
    console.log(`Elements with ratio < 4.5:1: ${result.below4_5.length}`);
    console.log(`Axe-core color-contrast violations: ${result.axeViolations.length}`);
    console.log(`\nTop 10 Lowest Contrast Ratios:`);
    console.log(`--------------------------------------------------------------------------------`);
    console.log(
      `#  | Ratio  | Text (truncated)             | FG Color            | BG Color            | Size / Weight | Selector`
    );
    console.log(`---|--------|------------------------------|---------------------|---------------------|---------------|---------`);
    result.lowest10.forEach((item, idx) => {
      const num = String(idx + 1).padStart(2, " ");
      const rat = String(item.ratio.toFixed(2)).padStart(6, " ");
      const txt = item.text.padEnd(28, " ").slice(0, 28);
      const fg = item.fgRgb.padEnd(19, " ");
      const bg = item.bgRgb.padEnd(19, " ");
      const font = `${item.fontSize} / ${item.fontWeight}`.padEnd(13, " ");
      console.log(`${num} | ${rat} | ${txt} | ${fg} | ${bg} | ${font} | ${item.selector}`);
    });
    console.log("");
  }

  await browser.close();
  console.log("================================================================================");
  console.log("CONTRAST AUDIT COMPLETE");
  console.log("================================================================================");
}

run().catch((err) => {
  console.error("Audit failed:", err);
  process.exit(1);
});
