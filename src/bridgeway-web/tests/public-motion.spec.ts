import { expect, test } from "@playwright/test";

test("the homepage hero is visible during its entrance and skips motion when requested", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".home-cover");
  const heading = hero.getByRole("heading", { level: 2 });
  await expect(heading).toHaveText("Bridge the referral gap");
  await expect(hero.getByRole("heading", { level: 1 })).toContainText("REFERRAL TRACKING SOFTWARE");
  const photo = hero.getByRole("img");
  const action = hero.getByRole("link", { name: "Request a walkthrough" });

  await expect(hero.getByText("Better referrals. Stronger communities.", { exact: true })).toHaveCount(0);
  await expect(hero.getByText("MADE FOR PEOPLE", { exact: true })).toHaveCount(0);
  await expect(hero.getByText("BRIDGE THE REFERRAL GAP", { exact: true })).toHaveCount(0);
  await expect(photo).toHaveCSS("animation-duration", "0.7s");
  await expect(photo).toHaveCSS("opacity", "1");
  await expect(heading).toHaveCSS("opacity", "1");
  await action.focus();
  await expect(action).toBeFocused();
  await expect(action).toHaveCSS("animation-name", "none");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(heading).toHaveCSS("animation-name", "none");
  await expect(photo).toHaveCSS("animation-name", "none");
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

  const properties = [
    "background-color",
    "background-image",
    "backdrop-filter",
    "border",
    "border-radius",
    "box-shadow",
    "color",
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
  const hero = main.locator(".home-cover");
  const camera = main.locator(".home-cover-image");
  const initialCamera = await camera.evaluate(element => getComputedStyle(element).transform);
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, 240);
  });
  await expect.poll(() => camera.evaluate(element => getComputedStyle(element).transform)).not.toBe(initialCamera);
  await expect(hero).toHaveCSS("position", "relative");
  await expect(main.locator(".referral-story, .product-journey")).toHaveCount(0);
  await expect(main.locator(".industry-section, [class*='quoteSection']")).toHaveCount(0);
  await expect(main.locator("#stories [class*='storyIndustryLinks'] a")).toHaveCount(2);
  await expect(main.locator("#stories [class*='storyIndustryLinks'] a").nth(0)).toHaveAttribute("href", "/industries/healthcare");
  await expect(main.locator("#stories [class*='storyIndustryLinks'] a").nth(1)).toHaveAttribute("href", "/industries/trades");
  const sectionBackgrounds = await main.locator("#handoff-demo, #stories")
    .evaluateAll(sections => sections.map(section => getComputedStyle(section).backgroundColor));
  expect(sectionBackgrounds[0]).toBe(sectionBackgrounds[1]);

  const walkthrough = page.locator(".walkthrough.home-walkthrough");
  await expect(walkthrough).toHaveCSS("background-color", "rgb(31, 38, 49)");
  await expect(walkthrough.locator(".bw-contact-form")).toHaveCSS("position", "static");
  await expect(walkthrough.getByRole("button", { name: "Request a walkthrough" })).toHaveCSS("border-radius", "999px");
  const footerActions = page.locator("footer.site-footer [class*='liveToolbar']");
  await expect(footerActions.getByRole("link", { name: "Email BridgeWay" })).toHaveAttribute("href", "mailto:support@bridgewayrefer.com");
  await expect(footerActions.getByRole("button", { name: "Back to top" })).toBeVisible();
  await expect(footerActions.getByRole("button", { name: /copy homepage link/i })).toHaveCount(0);
});

test("the homepage referral description keeps referral on its first line", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const description = page.locator(".home-cover [class*='heroDescription']");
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
  await expect(controls.nth(1)).toHaveCSS("background-color", "rgb(43, 53, 66)");
});

test("story carousel arrows stay centered and usable at desktop and mobile widths", async ({ page }) => {
  await page.goto("/");
  const controls = page.locator("#stories [class*='carouselButtons'] button");
  await expect(controls).toHaveCount(2);

  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (let index = 0; index < 2; index += 1) {
      const control = controls.nth(index);
      await expect(control).toHaveCSS("width", "44px");
      await expect(control).toHaveCSS("height", "44px");
      await expect(control).toHaveCSS("padding", "0px");
      await expect(control).toHaveCSS("border-radius", "50%");
    }
  }
});

test("the story dialog traps focus and makes the page background inert", async ({ page }) => {
  await page.goto("/");
  const trigger = page.locator("#stories button[class*='storyCard']").first();
  await trigger.click();

  const dialog = page.getByRole("dialog");
  const close = dialog.getByRole("button", { name: "Close story" });
  const conversation = dialog.getByRole("link", { name: /Start a conversation/ });
  await expect(close).toBeFocused();
  await expect(page.locator("main > section").first()).toHaveJSProperty("inert", true);

  await page.keyboard.press("Shift+Tab");
  await expect(conversation).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();

  await close.click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator("main > section").first()).toHaveJSProperty("inert", false);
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

test("the How it works tour plays on its own, yields to the visitor and respects reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/how-it-works");
  const tour = page.getByRole("region", { name: "One tap. One connected workspace." });
  await tour.scrollIntoViewIfNeeded();
  const current = tour.locator('button[aria-current="step"]');
  await expect(current).toContainText("A partner hands out your card");
  await expect(current).toContainText("A customer taps it", { timeout: 6000 });

  // A visitor's choice stops autoplay, so it is never overwritten.
  await tour.getByRole("button", { name: /They send the referral/ }).click();
  await expect(tour.getByRole("button", { name: /^(play|pause|reset)\b/i })).toHaveCount(0);
  await page.waitForTimeout(4000);
  await expect(current).toContainText("They send the referral");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await tour.scrollIntoViewIfNeeded();
  await page.waitForTimeout(4000);
  await expect(current).toContainText("A partner hands out your card");
  await tour.getByRole("button", { name: /It lands in your dashboard/ }).click();
  await expect(tour.getByText(/New referral from Alex G\./)).toBeVisible();
});
