import { expect, test, type Page } from "@playwright/test";

// Sign-in surfaces share one slab: a sign-in / create-account switch and a progress dial
// that counts real steps (BridgeWay signs in with Microsoft or Google, never passwords).

const dial = (page: Page) => page.getByRole("progressbar", { name: "Sign-in progress" });

async function providers(page: Page) {
  await page.route("**/api/auth/providers", route => route.fulfill({ json: { google: true } }));
}

test("sign-in shows both providers, and the dial follows the chosen account", async ({ page }) => {
  await providers(page);
  await page.goto("/sign-in");
  // Stop the provider redirect after the app has handled the click, so the page stays to be checked.
  await page.evaluate(() => window.addEventListener("click", event => event.preventDefault()));
  await expect(page.getByRole("heading", { name: "Sign in to your referral inbox.", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in with Microsoft" })).toHaveAttribute("href", "/staff/login?provider=microsoft");
  await expect(page.getByRole("link", { name: "Sign in with Google" })).toHaveAttribute("href", "/staff/login?provider=google");
  await expect(dial(page)).toHaveAttribute("aria-valuenow", "0");

  await page.getByRole("link", { name: "Sign in with Google" }).hover();
  await expect(dial(page)).toHaveAttribute("aria-valuenow", "4");
  await expect(page.getByRole("status").filter({ hasText: "Ready to continue with Google." })).toBeVisible();

  await page.getByRole("link", { name: "Sign in with Microsoft" }).click();
  await expect(dial(page)).toHaveAttribute("aria-valuenow", "8");
  await expect(page.getByRole("status").filter({ hasText: "Opening Microsoft sign-in…" })).toBeVisible();
});

test("the switch slides to Create account in place and keeps new businesses on the walkthrough path", async ({ page }) => {
  await providers(page);
  await page.goto("/sign-in");
  const toggle = page.getByRole("group", { name: "Account" });
  await expect(toggle.getByRole("button", { name: "Sign in" })).toHaveAttribute("aria-pressed", "true");
  const thumb = page.locator(".bw-groove-thumb");
  const before = (await thumb.boundingBox())!.x;

  await toggle.getByRole("button", { name: "Create account" }).click();
  await expect(toggle.getByRole("button", { name: "Create account" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Create your account.", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Book a walkthrough" })).toHaveAttribute("href", "/#walkthrough");
  await expect(page.locator('main a[href^="/signup"]')).toHaveCount(0);
  await expect.poll(async () => (await thumb.boundingBox())!.x).toBeGreaterThan(before + 40);

  await toggle.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to your referral inbox.", level: 1 })).toBeVisible();
});

test("business setup starts on Create account and the dial counts the setup steps", async ({ page }) => {
  await providers(page);
  await page.route("**/api/signup", route => route.fulfill({ json: { signedIn: true, enabled: true, plans: { workspace: { amountUsd: 50, available: true }, managedCalling: { amountUsd: 400, available: true } } } }));
  await page.goto("/signup");
  await expect(page.getByRole("group", { name: "Account" }).getByRole("button", { name: "Create account" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(dial(page)).toHaveAttribute("aria-valuenow", "4");
  await page.getByLabel("Business name").fill("Fictional Dental Studio");
  await expect(dial(page)).toHaveAttribute("aria-valuenow", "5");
  await page.getByLabel("Industry").selectOption("healthcare");
  await expect(dial(page)).toHaveAttribute("aria-valuenow", "6");
  await page.getByLabel("Business specialty").selectOption({ index: 1 });
  await expect(dial(page)).toHaveAttribute("aria-valuenow", "7");
  await expect(page.getByRole("status").filter({ hasText: "Ready for checkout." })).toBeVisible();
});

test("an expired staff session offers the accounts directly", async ({ page }) => {
  await providers(page);
  await page.route("**/api/staff/**", route => route.fulfill({ status: 401, json: { error: "signed out" } }));
  await page.goto("/staff");
  const slab = page.getByRole("alert", { name: "Session ended" });
  await expect(slab.getByRole("heading", { name: "Please sign in again" })).toBeVisible();
  await expect(slab.getByRole("link", { name: "Sign in with Microsoft" })).toHaveAttribute("href", "/staff/login?provider=microsoft");
  await expect(slab.getByText("Staff access")).toBeVisible();
});

test.describe("on iPhone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the slab fits the screen and every control is a full touch target", async ({ page }) => {
    await providers(page);
    await page.goto("/sign-in");
    await expect(page.getByRole("link", { name: "Sign in with Google" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    for (const control of await page.locator(".bw-slab :is(a, button):visible").all()) {
      expect((await control.boundingBox())!.height, await control.innerText()).toBeGreaterThanOrEqual(44);
    }
  });
});
