import { expect, test } from "@playwright/test";

test("What you get shows the sample dashboard and the card material picker", async ({ page, request }) => {
  await page.goto("/what-you-get");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("See it before");

  const dashboard = page.frameLocator('iframe[title="Sample BridgeWay dashboard with example numbers"]');
  await expect(dashboard.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
  await expect(dashboard.getByRole("heading", { name: "Submissions" })).toBeVisible();

  const card = page.getByRole("img", { name: /NFC referral card/ });
  await expect(card).toHaveAccessibleName(/^Metal /);
  for (const material of ["Wood", "Plastic", "Metal"]) {
    await page.getByRole("button", { name: new RegExp(`^${material}`) }).click();
    await expect(page.getByRole("button", { name: new RegExp(`^${material}`) })).toHaveAttribute("aria-pressed", "true");
    await expect(card).toHaveAccessibleName(new RegExp(`^${material} `));
  }
  await page.getByLabel("Business name").fill("Northline Heating & Air");
  await expect(card).toContainText("Northline Heating & Air");

  // Only the sample dashboard may be framed, and only by this site.
  const sample = await request.get("/preview/dashboard");
  expect(sample.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  expect(sample.headers()["content-security-policy"]).toContain("frame-ancestors 'self'");
  const publicPage = await request.get("/what-you-get");
  expect(publicPage.headers()["x-frame-options"]).toBe("DENY");
  expect(publicPage.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});
