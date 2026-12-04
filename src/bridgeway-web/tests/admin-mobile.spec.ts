import { expect, test } from "@playwright/test";

for (const width of [320, 390, 768]) {
  test(`admin navigation and sections fit at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 740 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route("**/api/admin/**", route => {
      const path = new URL(route.request().url()).pathname;
      switch (path) {
        case "/api/admin/session":
          return route.fulfill({ json: { acceptingGlobally: true } });
        case "/api/admin/businesses":
          return route.fulfill({ json: {
            businesses: [{ businessId: "workspace-demo", name: "An exceptionally long fictional workspace name", billingStatus: "not_configured", cards: 0, taps: 0, referrals: 0 }],
            totals: { businesses: 1, cards: 0, taps: 0, referrals: 0 },
          } });
        case "/api/admin/businesses/workspace-demo":
          return route.fulfill({ json: { business: { businessId: "workspace-demo", name: "An exceptionally long fictional workspace name", billingStatus: "not_configured" }, cards: [], partners: [], offices: [], members: [], invitations: [] } });
        case "/api/admin/businesses/workspace-demo/activity":
          return route.fulfill({ json: { activity: [] } });
        case "/api/admin/demo-requests":
          return route.fulfill({ json: { requests: [{ id: "demo", createdAt: "2026-11-20T00:00:00Z", name: "Jordan Lee", businessName: "Maple Orthodontics", email: "very-long-fictional-work-email@example.invalid", notes: "A long request with a URL https://example.invalid/very-long-path-to-check-word-wrapping" }] } });
        case "/api/admin/offices":
          return route.fulfill({ json: { offices: [{ id: "synthetic", businessId: "workspace-demo", name: "Fictional Receiving Office", active: true }] } });
        case "/api/admin/onboarding":
          return route.fulfill({ json: { customers: [], config: {} } });
        default:
          return route.fulfill({ status: 503, json: { error: "Unavailable in this fixture" } });
      }
    });
    await page.goto("/admin");
    const navigation = page.getByRole("navigation", { name: "Primary admin sections", exact: true });
    const toggle = navigation.getByRole("button", { name: "More", exact: true });
    const sectionMenu = page.getByRole("dialog", { name: "More sections" });
    const fits = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    };
    await expect(page.getByRole("heading", { name: "Workspace directory" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Platform metrics" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Billing status" })).toBeVisible();
    const railUsesBrandColor = await page.evaluate(() => {
      const root = document.querySelector(".admin-console");
      const rail = document.querySelector(".admin-tabs");
      if (!root || !rail) return false;
      const color = getComputedStyle(root).getPropertyValue("--phase-rail").trim();
      const probe = document.createElement("span");
      probe.style.color = color;
      document.body.append(probe);
      const resolvedColor = getComputedStyle(probe).color;
      probe.remove();
      return getComputedStyle(rail).backgroundColor === resolvedColor;
    });
    expect(railUsesBrandColor).toBe(true);
    if (width === 320) {
      await expect(page.locator(".admin-page-heading")).toHaveCSS("animation-name", "platform-arrive");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(page.locator(".admin-page-heading")).toHaveCSS("animation-name", "none");
    }
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    if (width === 390) await page.screenshot({ path: testInfo.outputPath("admin-directory.png") });
    await fits();
    await toggle.press("Enter");
    if (width === 390) await page.screenshot({ path: testInfo.outputPath("admin-sections.png") });
    await sectionMenu.getByRole("button", { name: "Website status", exact: true }).focus();
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    for (const [label, heading] of [
      ["Offices", "Offices"], ["NFC cards", "NFC cards"], ["Create business", "Create business"], ["Customer onboarding", "Customer onboarding"],
      ["Website status", "Website status"], ["Financial", "Financial overview"], ["Walkthrough requests", "Walkthrough requests"],
      ["Customer signup", "Customer signup"], ["Businesses", "Businesses"],
    ]) {
      const phoneLabel = ({ "NFC cards": "Cards", "Walkthrough requests": "Requests", Businesses: "Business", Financial: "Financial" } as Record<string, string>)[label];
      if (phoneLabel) {
        await navigation.getByRole("button", { name: phoneLabel, exact: true }).click();
      } else {
        await toggle.click();
        await sectionMenu.getByRole("button", { name: label, exact: true }).click();
      }
      const title = page.getByRole("heading", { name: heading, level: 1 });
      await expect(title).toBeFocused();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      if (label === "Offices") await expect(page.getByRole("row", { name: /Fictional Receiving Office/ })).toBeVisible();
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

test("admin directory pages hundreds of businesses and keeps acquisition actions discoverable", async ({ page }) => {
  const businesses = Array.from({ length: 540 }, (_, index) => ({
    businessId: `fixture-${index + 1}`,
    name: `Synthetic workspace ${String(index + 1).padStart(3, "0")}`,
    createdAt: new Date(Date.UTC(2025, 0, index + 1)).toISOString(),
    acceptReferrals: true,
    billingStatus: index % 2 ? "active" : "past_due",
    monthlyPriceUsd: 50,
    officeName: `Synthetic office ${index + 1}`,
    cards: 1, taps: 0, referrals: 0,
  }));
  await page.route("**/api/admin/**", route => {
    switch (new URL(route.request().url()).pathname) {
      case "/api/admin/session":
        return route.fulfill({ json: { acceptingGlobally: true, stripeConfigured: true, smtpConfigured: true } });
      case "/api/admin/businesses":
        return route.fulfill({ json: { businesses, totals: { businesses: 540, cards: 540, taps: 0, referrals: 0 } } });
      case "/api/admin/financial":
        return route.fulfill({ json: { connected: false, subscriptions: [] } });
      case "/api/admin/onboarding":
        return route.fulfill({ json: { customers: [], config: {} } });
      default:
        return route.fulfill({ status: 404, json: {} });
    }
  });
  await page.goto("/admin");
  const directory = page.getByRole("region", { name: "Workspace directory" });
  await expect(directory.getByText("1–12 of 540 businesses")).toBeVisible();
  await expect(directory.getByRole("row")).toHaveCount(13);
  await directory.getByRole("button", { name: "Next page" }).press("Enter");
  await expect(directory.getByText("13–24 of 540 businesses")).toBeVisible();
  await directory.getByLabel("Sort businesses").selectOption("newest");
  await expect(directory.getByRole("row").nth(1)).toContainText("Synthetic workspace 540");
  await directory.getByLabel("Filter by billing status").selectOption("past due");
  await expect(directory.getByText("1–12 of 270 businesses")).toBeVisible();
  await directory.getByRole("searchbox").fill("fixture-539");
  await expect(directory.getByText("1–1 of 1 business")).toBeVisible();
  await expect(directory.getByRole("button", { name: "Synthetic workspace 539" })).toBeVisible();
  await directory.getByRole("button", { name: "Onboard customer" }).click();
  await expect(page.getByRole("heading", { name: "Customer onboarding", level: 1 })).toBeFocused();
});
