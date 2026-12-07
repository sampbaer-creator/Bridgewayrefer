import { expect, test } from "@playwright/test";

// Local preview only exists on a development server. CI tests a production build, where it is switched off.
test.skip(!!process.env.CI, "local preview runs only under next dev");

test("staff dashboard local preview uses synthetic data and blocks writes", async ({ page }) => {
  await page.goto("/staff?local-preview=staff");

  await expect(page.locator(".local-preview-banner")).toContainText("Sample data only");
  await expect(page.locator(".staff-shell")).toBeVisible();
  await expect(page.locator(".staff-shell")).toContainText("Redwood Family Dental");
  await expect(page.locator(".staff-shell")).toContainText("Jordan Lee");

  const write = await page.evaluate(async () => {
    const response = await fetch("/api/staff/referrals", { method: "POST", body: "{}" });
    return { status: response.status, body: await response.json() };
  });
  expect(write.status).toBe(403);
  expect(write.body.error).toContain("not sent to the API");

  await page.getByRole("link", { name: "Exit preview" }).click();
  await expect(page).toHaveURL(/\/staff$/);
  await expect(page.locator(".local-preview-banner")).toHaveCount(0);
  expect((await page.context().cookies()).some(cookie => cookie.name === "bridgeway_local_preview")).toBe(false);
});

test("admin dashboard local preview renders its sample directory", async ({ page }) => {
  await page.goto("/admin?local-preview=admin");

  await expect(page.locator(".local-preview-banner")).toContainText("Sample data only");
  await expect(page.locator(".admin-console")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Workspace directory" })).toBeVisible();
  await expect(page.locator(".admin-console")).toContainText("Redwood Family Dental");
});
