import { expect, test, type Page } from "@playwright/test";
import { admin, staff } from "./helpers/dashboard-fixtures";

// The staff dashboard and the admin console use the dark frosted glass theme:
// translucent navy panels over the photo, light text, nothing left light.

async function lightSurfaces(page: Page) {
  return page.locator("main#main-content").evaluate(main => {
    function lum(color: string) {
      const m = color.match(/rgba?\(([^)]+)\)|color\(srgb ([^)]+)\)/);
      if (!m) return null;
      const parts = (m[1] ?? m[2]).split(/[ ,/]+/).filter(Boolean).map(Number);
      const scale = m[1] ? 255 : 1;
      const [r, g, b] = parts.slice(0, 3).map(v => v / scale);
      return { l: 0.2126 * r + 0.7152 * g + 0.0722 * b, alpha: parts[3] ?? 1 };
    }
    const lightBack = (el: Element) => { const c = lum(getComputedStyle(el).backgroundColor); return !!c && c.alpha > 0.5 && c.l > 0.75; };
    const bad: string[] = [];
    for (const el of main.querySelectorAll<HTMLElement>("*")) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height || el.closest("[hidden], dialog:not([open]), option, svg")) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      const ink = lum(cs.color);
      const label = `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 80);
      // A white active pill carries navy text: the one intended light surface.
      if (lightBack(el)) { if (!(ink && ink.l < 0.3)) bad.push(label); continue; }
      const hasText = [...el.childNodes].some(node => node.nodeType === 3 && node.textContent!.trim());
      if (!hasText || !ink || ink.l >= 0.45) continue;
      let onPill = false;
      for (let node = el.parentElement; node && node !== main; node = node.parentElement) if (lightBack(node)) { onPill = true; break; }
      if (!onPill) bad.push(label);
    }
    return bad;
  });
}

test.describe("dark glass workspace", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("staff sections stay dark, frosted and readable", async ({ page }) => {
    await staff(page);
    for (const section of ["overview", "inbox", "network", "settings"]) {
      await page.goto(`/staff#${section}`);
      await expect(page.locator("main#main-content .staff-content h1")).toBeVisible();
      await page.waitForTimeout(700);
      expect(await lightSurfaces(page), section).toEqual([]);
    }
    await page.goto("/staff#overview");
    const card = page.locator("main#main-content .phase-metric").first();
    await expect(card).toBeVisible();
    await page.waitForTimeout(800);
    await expect(card).toHaveCSS("backdrop-filter", /blur/);
    // No ancestor keeps a filter, which would switch the frosting off.
    expect(await card.evaluate(el => {
      for (let node = el.parentElement; node; node = node.parentElement) if (getComputedStyle(node).filter !== "none") return node.className;
      return null;
    })).toBeNull();
    const active = page.locator('.staff-sidebar-nav a[aria-current="location"]');
    await expect(active).toHaveCSS("color", "rgb(31, 38, 49)");
  });

  test("admin screens stay dark and the customer preview keeps its own look", async ({ page }) => {
    await admin(page);
    await page.goto("/admin");
    await expect(page.locator("main#main-content h1")).toBeVisible();
    await page.waitForTimeout(700);
    expect(await lightSurfaces(page)).toEqual([]);
    await page.getByRole("button", { name: "Fictional Dental Studio", exact: true }).first().click();
    await page.getByRole("button", { name: /Preview/ }).first().click();
    const preview = page.getByRole("dialog", { name: "Patient form preview" });
    await expect(preview).toBeVisible();
    // The preview sits outside the workspace, so it shows the light customer page.
    expect(await preview.evaluate(el => !el.closest("main"))).toBe(true);
    await expect(preview).toHaveCSS("background-color", /rgb\((2[4-5]\d), (2[4-5]\d), (2[4-5]\d)\)/);
  });
});

test.describe("dark glass on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("staff overview fits and the dock stays readable", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#overview");
    await expect(page.locator("main#main-content .staff-content h1")).toBeVisible();
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(await lightSurfaces(page)).toEqual([]);
  });
});
