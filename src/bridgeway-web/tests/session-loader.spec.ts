import { expect, test, type Page } from "@playwright/test";

// First open and refresh show a porcelain session check that matches the sign-in slab,
// then settle into the sign-in slab without a change of style.

const loader = (page: Page) => page.getByRole("region", { name: "Checking your session" });

async function holdStaffSession(page: Page) {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/auth/providers", route => route.fulfill({ json: { google: true } }));
  await page.route("**/api/staff/**", async route => { await held; await route.fulfill({ status: 401, json: { error: "signed out" } }); });
  return release;
}

test("the staff session check uses the slab and hands over to sign-in", async ({ page }) => {
  const release = await holdStaffSession(page);
  await page.goto("/staff");
  await expect(loader(page)).toBeVisible();
  await expect(page.locator("main#main-content")).toHaveAttribute("aria-busy", "true");
  await expect(loader(page).getByRole("heading", { name: "Checking your session…", level: 1 })).toBeVisible();
  await expect(loader(page).getByRole("progressbar", { name: "Session check" })).toBeVisible();
  await expect(loader(page).getByText("Staff access")).toBeVisible();
  await expect(loader(page).getByRole("status")).toHaveText("Verifying your session…");
  await loader(page).evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const box = (await loader(page).boundingBox())!;

  release();
  const slab = page.getByRole("alert", { name: "Session ended" });
  await expect(slab.getByRole("link", { name: "Sign in with Microsoft" })).toBeVisible();
  await expect(loader(page)).toHaveCount(0);
  // Same porcelain slab in the same place: only the contents change.
  const after = (await slab.boundingBox())!;
  expect(Math.abs(after.x - box.x)).toBeLessThan(2);
  expect(Math.abs(after.width - box.width)).toBeLessThan(2);
});

test("a slow check offers a refresh", async ({ page }) => {
  await page.clock.install();
  await holdStaffSession(page);
  await page.goto("/staff");
  await expect(loader(page)).toBeVisible();
  await expect(loader(page).getByRole("button", { name: "Refresh the page" })).toHaveCount(0);
  await page.clock.runFor(8500);
  await expect(loader(page).getByRole("status")).toHaveText("Still checking. This is taking longer than usual.");
  await expect(loader(page).getByRole("button", { name: "Refresh the page" })).toBeVisible();
  await expect(loader(page).getByRole("link", { name: "Sign in again instead" })).toHaveAttribute("href", "/sign-in");
});

test("the admin check keeps its error and Retry in the slab", async ({ page }) => {
  let down = true;
  await page.route("**/api/admin/**", route => down
    ? route.fulfill({ status: 503, json: { error: "Admin service is unavailable." } })
    : route.fulfill({ status: 401, json: { error: "signed out" } }));
  await page.goto("/admin");
  await expect(loader(page).getByText("Platform admin")).toBeVisible();
  await expect(loader(page).getByRole("heading", { name: "Checking admin access…" })).toBeVisible();
  await expect(loader(page).getByRole("alert")).toBeVisible();
  await expect(page.locator("main#main-content")).toHaveAttribute("aria-busy", "false");
  down = false;
  await loader(page).getByRole("button", { name: "Retry" }).click();
  await expect(loader(page)).toHaveCount(0);
});

test.describe("without a session cookie", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("staff opens straight on sign-in with no session check in between", async ({ page }) => {
    await holdStaffSession(page);
    await page.goto("/staff");
    // The API is held, so only the server's cookie hint can have chosen this screen.
    await expect(page.getByRole("alert", { name: "Session ended" }).getByRole("link", { name: "Sign in with Microsoft" })).toBeVisible();
    await expect(loader(page)).toHaveCount(0);
  });

  test("admin opens straight on admin sign-in", async ({ page }) => {
    await page.route("**/api/admin/**", () => new Promise(() => {}));
    await page.goto("/admin");
    await expect(page.getByRole("region", { name: "Platform admin sign-in" })).toBeVisible();
    await expect(loader(page)).toHaveCount(0);
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the dial rests instead of spinning", async ({ page }) => {
    await holdStaffSession(page);
    await page.goto("/staff");
    await expect(loader(page)).toBeVisible();
    const animations = await page.evaluate(() => document.getAnimations().filter(a => (a.effect as KeyframeEffect | null)?.target instanceof Element
      && ((a.effect as KeyframeEffect).target as Element).closest(".bw-slab-loading")).length);
    expect(animations).toBe(0);
  });
});

test.describe("on iPhone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the session check fits the screen", async ({ page }) => {
    await holdStaffSession(page);
    await page.goto("/staff");
    await expect(loader(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
