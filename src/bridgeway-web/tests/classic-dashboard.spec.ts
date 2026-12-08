import { expect, test } from "@playwright/test";
import { admin, staff } from "./helpers/dashboard-fixtures";

// The staff dashboard and the admin console use the classic business layout:
// a white page with a blue sidebar, KPI cards with trend lines, and no photo or frosted glass.

test.describe("classic dashboard", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("staff overview is a white page with a blue sidebar and KPI trend lines", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await staff(page);
    await page.goto("/staff#overview");
    await expect(page.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
    const main = page.locator("main#main-content");
    await expect(main).not.toHaveAttribute("data-workspace-material");
    await expect(page.locator(".staff-content")).toHaveCSS("backdrop-filter", "none");
    expect(await main.evaluate(element => getComputedStyle(element, "::before").backgroundImage)).not.toMatch(/url\(/);
    await expect(page.getByRole("complementary", { name: "Staff workspace navigation" })).toHaveCSS("background-color", "rgb(36, 57, 74)");
    await expect(page.locator(".staff-topbar")).toHaveCSS("background-color", "rgb(255, 255, 255)");

    const metrics = page.getByRole("region", { name: "Monthly totals", exact: true });
    await expect(metrics.locator(".phase-metric").first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(metrics.locator(".bw-sparkline").first()).toBeVisible();
    await expect(metrics.locator(".bw-delta").first()).toHaveAttribute("data-trend", /up|down|flat/);
  });

  test("admin console shares the sidebar, top bar and card style", async ({ page }) => {
    await admin(page);
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Businesses", level: 1 })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Admin sections" })).toHaveCSS("background-color", "rgb(36, 57, 74)");
    await expect(page.locator(".platform-topbar")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.locator(".phase-metric").first()).toHaveCSS("backdrop-filter", "none");
  });
});
