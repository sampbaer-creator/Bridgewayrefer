import { expect, test } from "@playwright/test";

for (const width of [320, 390, 768]) {
  test(`admin navigation and sections fit at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 740 });
    await page.route("**/api/admin/**", route => {
      const path = new URL(route.request().url()).pathname;
      switch (path) {
        case "/api/admin/session":
          return route.fulfill({ json: { acceptingGlobally: true } });
        case "/api/admin/businesses":
          return route.fulfill({ json: { businesses: [{ businessId: "workspace-demo", name: "An exceptionally long fictional workspace name", billingStatus: "not_configured", cards: 0, taps: 0, referrals: 0 }] } });
        case "/api/admin/businesses/workspace-demo":
          return route.fulfill({ json: { business: { businessId: "workspace-demo", name: "An exceptionally long fictional workspace name", billingStatus: "not_configured" }, cards: [], partners: [], offices: [], members: [], invitations: [] } });
        case "/api/admin/businesses/workspace-demo/activity":
          return route.fulfill({ json: { activity: [] } });
        case "/api/admin/demo-requests":
          return route.fulfill({ json: { requests: [{ id: "demo", createdAt: "2026-11-20T00:00:00Z", name: "Jordan Lee", businessName: "Maple Orthodontics", email: "very-long-fictional-work-email@example.invalid", notes: "A long request with a URL https://example.invalid/very-long-path-to-check-word-wrapping" }] } });
        case "/api/admin/onboarding":
          return route.fulfill({ json: { customers: [], config: {} } });
        default:
          return route.fulfill({ status: 503, json: { error: "Unavailable in this fixture" } });
      }
    });
    await page.goto("/admin");
    const navigation = page.getByRole("navigation", { name: "Admin sections" });
    const toggle = navigation.getByRole("button", { name: "Sections", exact: true });
    const fits = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    };
    await expect(page.getByRole("heading", { name: "Workspace directory" })).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    if (width === 390) await page.screenshot({ path: testInfo.outputPath("admin-directory.png") });
    await fits();
    await toggle.press("Enter");
    if (width === 390) await page.screenshot({ path: testInfo.outputPath("admin-sections.png") });
    await navigation.getByRole("button", { name: "Financial" }).focus();
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    for (const [label, heading] of [
      ["NFC cards", "NFC cards"], ["Create business", "Create business"], ["Customer onboarding", "Customer onboarding"],
      ["Website status", "Website status"], ["Financial", "Financial overview"], ["Walkthrough requests", "Walkthrough requests"],
      ["Customer signup", "Customer signup"], ["Businesses", "Businesses"],
    ]) {
      await toggle.click();
      await navigation.getByRole("button", { name: label, exact: true }).click();
      const title = page.getByRole("heading", { name: heading, level: 1 });
      await expect(title).toBeFocused();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      if (label === "Walkthrough requests") await expect(page.getByText("very-long-fictional-work-email@example.invalid")).toBeVisible();
      await fits();
    }
    await page.getByRole("button", { name: "An exceptionally long fictional workspace name" }).click();
    await expect(page.getByRole("heading", { name: "An exceptionally long fictional workspace name", level: 1 })).toBeVisible();
    for (const label of ["Patient form", "Business settings", "People", "Activity"]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect(page.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
      await fits();
    }
  });
}
