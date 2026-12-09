import { expect, test, type Page } from "@playwright/test";

const dashboard = (page: Page) => page.frameLocator('iframe[src="/preview/dashboard"]');
const metric = (page: Page, label: string) => dashboard(page).locator(".phase-metric", { has: page.locator(`h2:text-is("${label}")`) }).locator("strong");

test("the How it works menu links to the overview, dashboard demo and NFC cards", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const toggle = page.locator(".public-nav").getByRole("button", { name: "How it works" });
  await expect.poll(() => toggle.evaluate(el => Object.keys(el).some(key => key.startsWith("__reactProps")))).toBe(true);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.locator(".public-nav").getByRole("link", { name: "NFC cards" }).click();
  await expect(page).toHaveURL(/\/how-it-works\/nfc-cards$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your brand.");
});

test("the sample dashboard works without the API and keeps its numbers consistent", async ({ page }) => {
  const apiCalls: string[] = [];
  page.on("request", request => { if (new URL(request.url()).pathname.startsWith("/api/")) apiCalls.push(request.url()); });
  await page.goto("/preview/dashboard");
  await expect(page.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
  const attention = page.locator(".phase-metric", { has: page.locator('h2:text-is("Needs attention")') }).locator("strong");
  const completed = page.locator(".phase-metric", { has: page.locator('h2:text-is("Completed referrals")') }).locator("strong");
  await expect(attention).toHaveText("3");
  await expect(completed).toHaveText("9");

  // Completing the overdue, unassigned referral takes it out of the follow-up queue and counts it as completed.
  await page.getByRole("link", { name: "Referral inbox" }).first().click();
  await expect(page.getByRole("heading", { name: "Referrals", level: 1 })).toBeVisible();
  await page.getByLabel("Assigned staff for Avery L.").selectOption({ label: "Dana M." });
  await page.getByLabel("Status for Avery L.").selectOption("Completed");
  await page.getByRole("link", { name: "Overview" }).first().click();
  await expect(attention).toHaveText("2");
  await expect(completed).toHaveText("10");

  await page.getByRole("link", { name: "Referral network" }).first().click();
  await expect(page.getByRole("heading", { name: "Receiving offices" })).toBeVisible();
  expect(apiCalls).toEqual([]);
});

test("the card designer switches materials and shows a local logo", async ({ page }) => {
  await page.goto("/how-it-works/nfc-cards");
  const designer = page.locator("#designer");
  const card = designer.getByRole("img", { name: /NFC referral card/ });
  await designer.getByRole("button", { name: /^Metal/ }).click();
  await expect(card).toHaveAccessibleName(/^Metal .*front view/);
  await designer.getByRole("button", { name: /^Wood/ }).click();
  await expect(card).toHaveAccessibleName(/^Wood /);
  await designer.getByLabel("Business name").fill("Northline Heating & Air");
  await expect(card).toContainText("Northline Heating & Air");
  await designer.locator('input[type="file"]').setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="#16324A"/></svg>') });
  await expect(card.locator("img")).toHaveAttribute("src", /^data:image\/svg\+xml/);
  await designer.getByRole("button", { name: "Back", exact: true }).click();
  await expect(card).toHaveAccessibleName(/back view/);
  await designer.getByRole("button", { name: "Reset design" }).click();
  await expect(designer.getByLabel("Business name")).toHaveValue("Juniper Dental Studio");
  await expect(card.locator("img")).toHaveCount(0);
});

test("the product tour delivers its referral to the dashboard once", async ({ page }) => {
  await page.goto("/how-it-works");
  await page.locator("#tour").scrollIntoViewIfNeeded();
  await expect(metric(page, "Submissions")).toHaveText("16");
  await page.getByRole("button", { name: /It lands in your dashboard/ }).click();
  await expect(metric(page, "Submissions")).toHaveText("17");
  await expect(metric(page, "Needs attention")).toHaveText("4");
  await page.getByRole("button", { name: /It lands in your dashboard/ }).click();
  await expect(metric(page, "Submissions")).toHaveText("17");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(metric(page, "Submissions")).toHaveText("16");
});

test("only the sample dashboard may be framed, and only by this site", async ({ request }) => {
  const sample = await request.get("/preview/dashboard");
  expect(sample.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  expect(sample.headers()["content-security-policy"]).toContain("frame-ancestors 'self'");
  expect(sample.headers()["x-robots-tag"]).toContain("noindex");
  for (const path of ["/", "/how-it-works", "/staff"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.headers()["x-frame-options"]).toBe("DENY");
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const path of ["/how-it-works", "/how-it-works/dashboard", "/how-it-works/nfc-cards"]) expect(sitemap).toContain(path);
  expect(sitemap).not.toContain("/preview");
});
