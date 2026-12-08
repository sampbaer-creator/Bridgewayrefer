import { expect, test, type Page } from "@playwright/test";

// Sign-in screens share one split card: the bridge photo on the left and the form on the right.
// BridgeWay signs in with Microsoft or Google, never passwords.

async function providers(page: Page) {
  await page.route("**/api/auth/providers", route => route.fulfill({ json: { google: true } }));
}

test("sign-in shows the bridge photo and both providers", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await providers(page);
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: "Hello again!", level: 1 })).toBeVisible();
  await expect(page.getByText("Welcome back, you’ve been missed!")).toBeVisible();
  await expect(page.locator(".bw-auth-photo img")).toHaveAttribute("src", "/photos/bridge-our-story.webp");
  await expect(page.locator(".bw-auth-photo")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in with Microsoft" })).toHaveAttribute("href", "/staff/login?provider=microsoft");
  await expect(page.getByRole("link", { name: "Sign in with Google" })).toHaveAttribute("href", "/staff/login?provider=google");
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

test("Create account switches in place and keeps new businesses on the walkthrough path", async ({ page }) => {
  await providers(page);
  await page.goto("/sign-in");
  await expect(page.getByText("Not a member?")).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Create your account.", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Book a walkthrough" })).toHaveAttribute("href", "/#walkthrough");
  await expect(page.locator('main a[href^="/signup"]')).toHaveCount(0);

  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Hello again!", level: 1 })).toBeVisible();
});

test("business setup starts on Create account with the setup form", async ({ page }) => {
  await providers(page);
  await page.route("**/api/signup", route => route.fulfill({ json: { signedIn: true, enabled: true, plans: { workspace: { amountUsd: 50, available: true }, managedCalling: { amountUsd: 400, available: true } } } }));
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "Create your account.", level: 1 })).toBeVisible();
  await expect(page.getByText("Already have an account?")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await page.getByLabel("Business name").fill("Fictional Dental Studio");
  await page.getByLabel("Industry").selectOption("healthcare");
  await page.getByLabel("Business specialty").selectOption({ index: 1 });
  await expect(page.getByLabel("Business name")).toHaveValue("Fictional Dental Studio");
});

test("an expired staff session offers the accounts directly", async ({ page }) => {
  await providers(page);
  await page.route("**/api/staff/**", route => route.fulfill({ status: 401, json: { error: "signed out" } }));
  await page.goto("/staff");
  const card = page.getByRole("alert", { name: "Session ended" });
  await expect(card.getByRole("heading", { name: "Please sign in again" })).toBeVisible();
  await expect(card.getByRole("link", { name: "Sign in with Microsoft" })).toHaveAttribute("href", "/staff/login?provider=microsoft");
  await expect(card.getByText("Staff access")).toBeVisible();
});

test.describe("on iPhone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the form fills the screen without the photo and every control is a full touch target", async ({ page }) => {
    await providers(page);
    await page.goto("/sign-in");
    await expect(page.getByRole("link", { name: "Sign in with Google" })).toBeVisible();
    await expect(page.locator(".bw-auth-photo")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    for (const control of await page.locator(".bw-slab :is(a, button):visible").all()) {
      expect((await control.boundingBox())!.height, await control.innerText()).toBeGreaterThanOrEqual(44);
    }
  });
});
