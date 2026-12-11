import { expect, test } from "@playwright/test";

test("the homepage hero is visible during its entrance and skips motion when requested", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator("#top");
  const heading = hero.getByRole("heading", { level: 2 });
  await expect(heading).toHaveText("Bridge the referral gap");
  await expect(hero.getByRole("heading", { level: 1 })).toContainText("REFERRAL TRACKING SOFTWARE");
  const photo = hero.getByRole("img", { name: "A suspension bridge over calm water at sunset" });
  const action = hero.getByRole("link", { name: "Request a walkthrough" });

  await expect(hero.getByText("Better referrals. Stronger communities.", { exact: true })).toHaveCount(0);
  await expect(hero.getByText("MADE FOR PEOPLE", { exact: true })).toHaveCount(0);
  await expect(hero.getByText("BRIDGE THE REFERRAL GAP", { exact: true })).toHaveCount(0);
  // The photo settles into its rounded frame (Maven-style) while staying fully visible.
  await expect(hero.locator(".mm-hero-frame")).toHaveCSS("animation-name", "mm-hero-round");
  await expect(photo).toHaveCSS("opacity", "1");
  await expect(heading).toHaveCSS("opacity", "1");
  await action.focus();
  await expect(action).toBeFocused();
  await expect(action).toHaveCSS("animation-name", "none");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(heading).toHaveCSS("animation-name", "none");
  await expect(photo).toHaveCSS("animation-name", "none");
  await expect(hero.locator(".mm-hero-frame")).toHaveCSS("animation-name", "none");
  await expect(hero).not.toHaveCSS("position", "sticky");
});

test("the homepage hero has one primary CTA matching the header walkthrough button", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("A HANDOFF, NOT A HANDOFF")).toHaveCount(0);
  await expect(page.locator("section#handoff")).toHaveCount(0);
  const handoff = page.locator("section#handoff-demo");
  await expect(handoff.getByRole("heading", { name: /From introduction/ })).toBeVisible();

  const heroActions = page.locator("#top .public-nav-cta");
  const headerCta = page.locator(".public-header .public-nav-cta");
  await expect(heroActions).toHaveCount(1);
  await expect(heroActions).toHaveText("Request a walkthrough");
  await expect(heroActions).toHaveAttribute("href", "#walkthrough");
  await expect(heroActions.locator("svg")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Explore the handoff/ })).toHaveCount(0);

  // The hero button is the light variant of the header button (it sits on a photo), so colours differ;
  // its shape, type and spacing must still match.
  const properties = [
    "background-image",
    "backdrop-filter",
    "border-radius",
    "border-width",
    "font-family",
    "font-size",
    "font-weight",
    "line-height",
    "min-height",
    "padding",
    "text-shadow",
  ];
  const styles = await Promise.all(properties.map(property => Promise.all([
    headerCta.evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), property),
    heroActions.evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), property),
  ])));
  for (const [headerStyle, heroStyle] of styles) {
    expect(heroStyle).toBe(headerStyle);
  }
});

test("the live homepage shares prototype scroll motion and removes duplicate workflow sections", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");

  const main = page.locator("main.homepage-experience");
  const hero = main.locator("#top");
  // The photo frame draws in on load; scrolling reveals the next sections without moving the hero.
  await expect(hero.locator(".mm-hero-frame")).toHaveCSS("animation-name", "mm-hero-round");
  await expect(hero).toHaveCSS("position", "relative");
  await expect(main.locator(".referral-story, .product-journey")).toHaveCount(0);
  await expect(main.locator(".industry-section, [class*='quoteSection']")).toHaveCount(0);
  await expect(main.locator("#stories a")).toHaveCount(2);
  await expect(main.locator("#stories a").nth(0)).toHaveAttribute("href", "/industries/healthcare");
  await expect(main.locator("#stories a").nth(1)).toHaveAttribute("href", "/industries/trades");
  // Alternating bands: the handoff demo is a dark sheet, the stories sit on the light page.
  await expect(main.locator("#handoff-demo")).toHaveCSS("background-color", "rgb(48, 50, 54)");
  await expect(main.locator("#stories")).not.toHaveCSS("background-color", "rgb(48, 50, 54)");

  const walkthrough = page.locator(".walkthrough.home-walkthrough");
  await expect(page.locator("footer.site-footer")).toHaveCSS("background-color", "rgb(48, 50, 54)");
  await expect(walkthrough.locator(".bw-contact-form")).toHaveCSS("position", "static");
  await expect(walkthrough.getByRole("button", { name: "Request a walkthrough" })).toHaveCSS("border-radius", "4px");
  const footerActions = page.locator("footer.site-footer [class*='liveToolbar']");
  await expect(footerActions.getByRole("link", { name: "Email BridgeWay" })).toHaveAttribute("href", "mailto:support@bridgewayrefer.com");
  await expect(footerActions.getByRole("button", { name: "Back to top" })).toBeVisible();
  await expect(footerActions.getByRole("button", { name: /copy homepage link/i })).toHaveCount(0);
});

test("the homepage referral description keeps referral on its first line", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const description = page.locator("#top [class*='heroDescription']");
  const referralStartsOnFirstLine = await description.evaluate(element => {
    const textNode = element.firstChild;
    const text = textNode?.textContent ?? "";
    const introIndex = text.indexOf("Customers");
    const referralIndex = text.indexOf("referral");
    if (!textNode || introIndex < 0 || referralIndex < 0) return false;

    const lineTop = (start: number, length: number) => {
      const range = document.createRange();
      range.setStart(textNode, start);
      range.setEnd(textNode, start + length);
      return range.getBoundingClientRect().top;
    };

    return Math.abs(lineTop(introIndex, "Customers".length) - lineTop(referralIndex, "referral".length)) < 1;
  });
  expect(referralStartsOnFirstLine).toBe(true);
});

test("the handoff phone keeps a usable portrait shape on desktop and mobile", async ({ page }) => {
  await page.goto("/#handoff-demo");
  const phone = page.locator("#handoff-demo [class*='phoneFrame']");

  for (const viewport of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
    await page.setViewportSize(viewport);
    await expect(phone).toBeVisible();

    const bounds = await phone.boundingBox();
    if (!bounds) throw new Error("The handoff phone frame is not rendered");
    expect(bounds.height / bounds.width).toBeGreaterThan(1.7);
    await expect(phone.getByRole("button", { name: "Tap to begin" })).toBeVisible();
    const status = phone.locator("[class*='phoneStatus']");
    await expect(status).toHaveCSS("top", "30px");
    await expect(status).toHaveCSS("font-size", "11px");
    await expect(status.getByText("9:41")).toBeVisible();
    await expect(phone.locator("[class*='phoneScreen']")).toHaveCSS("overflow-y", "auto");
  }
});

test("homepage quick actions use consistent, padded glass buttons", async ({ page }) => {
  await page.goto("/");
  const toolbar = page.locator("footer.site-footer [class*='liveToolbar']");
  const controls = toolbar.locator("a, button");
  await expect(controls).toHaveCount(2);
  await expect(controls.nth(0)).toHaveAttribute("href", "mailto:support@bridgewayrefer.com");
  await expect(controls.nth(1)).toHaveAttribute("aria-label", "Back to top");

  for (let index = 0; index < 2; index += 1) {
    const control = controls.nth(index);
    await expect(control).toHaveCSS("width", "44px");
    await expect(control).toHaveCSS("height", "44px");
    await expect(control).toHaveCSS("padding", "0px");
    await expect(control).toHaveCSS("border-radius", "14px");
  }

  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
  });
  await controls.nth(1).scrollIntoViewIfNeeded();
  await controls.nth(1).hover();
  await expect(controls.nth(1)).toHaveCSS("background-color", "rgb(217, 204, 186)");
});

test("public content stays visible when an observer never reports an intersection", async ({ page }) => {
  await page.addInitScript(() => {
    window.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
  });

  await page.goto("/#walkthrough");
  const industryLink = page.getByRole("link", { name: /^Healthcare/ }).last();
  const form = page.getByRole("form", { name: "Start Your Bridge" });
  await expect(industryLink).toHaveCSS("opacity", "1");
  await expect(form).toHaveCSS("opacity", "1");
  await expect(page).toHaveURL(/#walkthrough$/);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".home-cover-image > img")).toHaveCSS("animation-name", "none");
  await expect(form).toHaveCSS("opacity", "1");
});

test("FAQ disclosure communicates its expanded state and keeps keyboard focus", async ({ page }) => {
  await page.goto("/faq");
  const disclosure = page.locator("#faqs details").first();
  const summary = disclosure.locator("summary");
  const answer = disclosure.locator("p");
  await summary.focus();
  await expect(answer).toBeHidden();
  await summary.press("Enter");
  await expect(summary).toBeFocused();
  await expect(answer).toBeVisible();
  await expect(disclosure).toHaveJSProperty("open", true);
  await summary.press("Space");
  await expect(summary).toBeFocused();
  await expect(answer).toBeHidden();
  await expect(disclosure).toHaveJSProperty("open", false);
});

test("the iPhone layout fits compact widths and keeps the floating menu usable", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open menu" });
  await toggle.click();
  const menu = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(menu.getByRole("link", { name: "Request a walkthrough" })).toBeVisible();
  await menu.getByText("About", { exact: true }).click();
  await expect(menu.getByRole("link", { name: "FAQ" })).toBeVisible();
  await menu.getByText("About", { exact: true }).press("Escape");
  await expect(menu.getByRole("link", { name: "FAQ" })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(menu).toBeHidden();

  for (const width of [320, 375, 390, 428, 440]) {
    await page.setViewportSize({ width, height: 820 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("the homepage shows the two approved industry stories", async ({ page }) => {
  await page.goto("/");
  const stories = page.locator("#stories");
  await expect(stories.getByRole("heading", { level: 3 })).toHaveText([
    "Care that carries through.", "The next step, made simple.",
  ]);
});
