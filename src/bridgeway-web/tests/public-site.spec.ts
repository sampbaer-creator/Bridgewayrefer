import { expect, test } from "@playwright/test";

test("the shared public header keeps its position across routes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const header = page.locator(".public-header");
  const positions = async () => header.evaluate(element => {
    const selectors = [".brand", ".public-nav a", ".public-nav-cta"];
    return selectors.map(selector => {
      const rect = element.querySelector(selector)!.getBoundingClientRect();
      return { x: rect.x, y: rect.y };
    });
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(header.locator(".public-nav-cta")).toHaveCSS("background-image", "none");
  await expect(page.locator("#walkthrough")).toBeVisible();
  const home = await positions();
  for (const path of ["/industries/healthcare", "/industries/trades", "/sign-in"]) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const current = await positions();
    for (const [index, reference] of home.entries()) {
      expect(Math.abs(current[index].x - reference.x), path).toBeLessThanOrEqual(1);
      expect(Math.abs(current[index].y - reference.y), path).toBeLessThanOrEqual(1);
    }
  }
});

test("the About dropdown opens on hover and remains keyboard accessible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const about = page.locator(".public-nav .about-menu");
  const toggle = about.getByRole("button", { name: "About" });
  await toggle.hover();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const faq = about.getByRole("link", { name: "FAQ" });
  await expect(faq).toBeVisible();

  const toggleBox = await toggle.boundingBox();
  const faqBox = await faq.boundingBox();
  if (!toggleBox || !faqBox) throw new Error("The About dropdown is not rendered");
  await page.mouse.move(
    (toggleBox.x + toggleBox.width / 2),
    (toggleBox.y + toggleBox.height + faqBox.y) / 2,
    { steps: 4 },
  );
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.mouse.move(faqBox.x + faqBox.width / 2, faqBox.y + faqBox.height / 2, { steps: 4 });
  await expect(faq).toBeVisible();
  await page.mouse.move(10, 800);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  // Clicking About after a hover opened it pins it open; a click elsewhere closes it.
  await toggle.hover();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.mouse.move(10, 800);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.mouse.click(10, 800);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
});

test("About opens on click even when the pointer was already resting on it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const toggle = page.locator(".public-nav").getByRole("button", { name: "About" });
  // A cold dev server can paint the header before React hydrates it, and may still be compiling
  // and reloading; let the page settle and the button be wired up first.
  await page.waitForLoadState("networkidle");
  await expect.poll(() => toggle.evaluate(el => Object.keys(el).some(key => key.startsWith("__reactProps")))).toBe(true);
  // No hover first: a click alone must open it.
  await toggle.dispatchEvent("click");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.locator(".public-nav").getByRole("link", { name: "Our Story" }).click();
  await expect(page).toHaveURL(/\/our-story$/);
});

test.describe("About on iPhone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a tapped link still opens when the browser moves focus away first, as Safari does", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).tap();
    const menu = page.locator(".mobile-menu");
    const toggle = menu.getByRole("button", { name: "About" });
    await toggle.tap();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const blog = menu.getByRole("link", { name: "Blog" });
    await expect(blog).toBeVisible();
    expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);

    // Safari: pressing a link does not focus it, so focus leaves the menu with no related target.
    await toggle.focus();
    await blog.dispatchEvent("pointerdown", { pointerType: "touch" });
    await toggle.evaluate(element => (element as HTMLElement).blur());
    await expect(blog).toBeVisible();
    await blog.dispatchEvent("pointerup", { pointerType: "touch" });
    await blog.tap();
    await expect(page).toHaveURL(/\/blog$/);
  });
});

test("the mobile menu restores focus and navigates to homepage anchors", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/industries/trades");
  await expect(page.locator(".public-header .public-nav-cta")).toBeHidden();
  expect(await page.locator(".public-header .brand-logo").evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(100);
  const toggle = page.getByRole("button", { name: "Open menu" });
  await expect(toggle).toBeEnabled();
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await page.locator("#mobile-menu").getByRole("button", { name: "About" }).click();
  await page.locator("#mobile-menu").getByRole("link", { name: "FAQ" }).click();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("unavailable Managed Calling asks the customer to contact BridgeWay; the chooser still switches plans", async ({ page }) => {
  let posts = 0;
  await page.route("**/api/signup", route => {
    if (route.request().method() === "POST") posts++;
    return route.fulfill({ json: { signedIn: true, enabled: true, plans: { workspace: { amountUsd: 50, available: true }, managedCalling: { amountUsd: 400, available: false } } } });
  });
  await page.goto("/signup?plan=managed-calling");
  // The sign-in slab adds its own progress status; check the plan message itself.
  await expect(page.getByRole("status").filter({ hasText: "This plan requires help from BridgeWay" })).toBeVisible();
  await expect(page.getByRole("button", { name: /continue to stripe/i })).toHaveCount(0);
  await expect(page.getByRole("radio")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Business signup" }).getByRole("link", { name: "Contact BridgeWay" }).last()).toHaveAttribute("href", "/#walkthrough");
  // The general /signup page keeps the chooser, and switching plans updates the address.
  await page.goto("/signup");
  await page.getByRole("radio", { name: /^managed calling/i }).check();
  await expect(page).toHaveURL(/plan=managed-calling$/);
  await page.getByRole("radio", { name: /^referral workspace/i }).check();
  await expect(page).toHaveURL(/plan=workspace$/);
  await expect(page.getByRole("region", { name: "Business signup" }).getByRole("radio", { name: /^referral workspace/i })).toBeChecked();
  expect(posts).toBe(0);
});

test("both signup providers receive the chosen plan", async ({ page }) => {
  await page.route("**/api/signup", route => route.fulfill({ json: { signedIn: false, enabled: true, plans: { workspace: { amountUsd: 50, available: true }, managedCalling: { amountUsd: 400, available: true } } } }));
  await page.route("**/api/auth/providers", route => route.fulfill({ json: { google: true } }));
  await page.goto("/signup?plan=managed-calling");
  for (const provider of ["Microsoft", "Google"]) {
    await expect(page.getByRole("link", { name: `Sign up with ${provider}` })).toHaveAttribute("href", new RegExp(`flow=signup&plan=managed-calling&provider=${provider.toLowerCase()}`));
  }
});

test("the cookie banner stays fixed and dismissing it does not move the homepage", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Cookie choices" });
  const main = page.locator("#main-content");
  await expect(banner).toHaveCSS("position", "fixed");
  await page.evaluate(() => document.fonts.ready);
  const top = await main.evaluate(element => element.getBoundingClientRect().top);
  await banner.getByRole("button", { name: "Decline" }).click();
  await expect(banner).toHaveCount(0);
  expect(await main.evaluate(element => element.getBoundingClientRect().top)).toBe(top);
  const settings = page.getByRole("button", { name: "Cookie settings" });
  await settings.click();
  await expect(banner).toBeFocused();
  await banner.getByRole("button", { name: "Decline" }).click();
  await expect(settings).toBeFocused();
});

test("cookie settings preserve Global Privacy Control", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "globalPrivacyControl", { value: true });
    localStorage.setItem("bridgeway.analytics-consent", "granted");
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Cookie settings" }).click();
  await expect(page.getByRole("region", { name: "Cookie choices" })).toBeHidden();
  await expect(page.locator('script[src*="googletagmanager.com/gtm.js"]')).toHaveCount(0);
});
