import { expect, test } from "@playwright/test";

// Draft glass dashboard at /preview/glass: sample data only, never indexed.

test("the draft switches sections from the pills and the rail, over a frosted photo", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const response = await page.goto("/preview/glass");
  expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(page.getByRole("heading", { name: "Good evening, Sam", level: 1 })).toBeVisible();
  await expect(page.getByText("Draft preview · sample data")).toBeVisible();
  await expect(page.locator(".site-header")).toHaveCount(0);

  // Every rail icon has a real size (a site-wide button padding once squeezed them to zero).
  for (const icon of await page.locator(".gd-rail button svg").all()) expect((await icon.boundingBox())!.width).toBeGreaterThan(10);

  // Once the entrance settles no ancestor keeps a filter, so backdrop-filter can frost the photo.
  const card = page.locator(".gd-kpi").first();
  await expect.poll(() => card.evaluate(element => {
    for (let node: Element | null = element.parentElement; node; node = node.parentElement) if (getComputedStyle(node).filter !== "none") return false;
    return getComputedStyle(element).backdropFilter.includes("blur");
  })).toBe(true);

  const pills = page.getByRole("navigation", { name: "Dashboard sections" });
  await pills.getByRole("button", { name: "Inbox" }).click();
  await expect(page.getByRole("heading", { name: "Inbox", level: 1 })).toBeVisible();
  await expect(pills.getByRole("button", { name: "Inbox" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: /James Chen/ }).click();
  await expect(page.getByRole("heading", { name: "James Chen", level: 2 })).toBeVisible();

  await page.getByRole("navigation", { name: "Quick sections" }).getByRole("button", { name: "Offices" }).click();
  await expect(page.getByRole("heading", { name: "Referring offices", level: 1 })).toBeVisible();
  await page.getByRole("group", { name: "Filter offices" }).getByRole("button", { name: "Trades" }).click();
  await expect(page.getByRole("heading", { name: "Ridge Plumbing" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Harbor Ortho" })).toHaveCount(0);
});

test.describe("draft on iPhone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("fits the screen and keeps every section reachable from the pills", async ({ page }) => {
    await page.goto("/preview/glass");
    await expect(page.getByRole("heading", { name: "Good evening, Sam" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const pills = page.getByRole("navigation", { name: "Dashboard sections" });
    for (const name of ["Overview", "Inbox", "Offices"]) await expect(pills.getByRole("button", { name })).toBeInViewport();
    await pills.getByRole("button", { name: "Offices" }).tap();
    await expect(page.getByRole("heading", { name: "Referring offices" })).toBeVisible();
  });
});
