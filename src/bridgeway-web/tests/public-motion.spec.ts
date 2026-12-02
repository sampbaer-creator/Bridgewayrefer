import { expect, test } from "@playwright/test";

test("the homepage hero is visible during its entrance and skips motion when requested", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".home-cover");
  const heading = hero.getByRole("heading", { level: 1 });
  const card = hero.locator(".bw-physical-card");
  const action = hero.getByRole("link", { name: "Request a walkthrough" });

  await expect(card).toHaveCSS("animation-duration", "1.65s");
  await expect(card).toHaveCSS("opacity", "1");
  await expect(heading).toHaveCSS("opacity", "1");
  await action.focus();
  await expect(action).toBeFocused();
  await expect(action).toHaveCSS("animation-name", "none");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(heading).toHaveCSS("animation-name", "none");
  await expect(card).toHaveCSS("animation-name", "none");
  await expect(hero).not.toHaveCSS("position", "sticky");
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
  const form = page.getByRole("form", { name: "Request a walkthrough" });
  await expect(industryLink).toHaveCSS("opacity", "1");
  await expect(form).toHaveCSS("opacity", "1");
  await expect(page).toHaveURL(/#walkthrough$/);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".home-cover .bw-physical-card")).toHaveCSS("animation-name", "none");
  await expect(form).toHaveCSS("opacity", "1");
});

test("FAQ disclosure communicates its expanded state and keeps keyboard focus", async ({ page }) => {
  await page.goto("/faq");
  const disclosure = page.locator("main details").first();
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

test("the example referral arrives in the inbox and supports reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/how-it-works");
  const story = page.getByRole("region", { name: "Referral walkthrough" });
  const status = story.getByRole("status");

  await story.scrollIntoViewIfNeeded();
  await expect(story.getByRole("button", { name: "Submit", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(story.getByRole("button", { name: "Follow up" })).toHaveAttribute("aria-pressed", "true");
  await expect(story.locator(".demo-inbox-row")).toContainText("New");
  await story.getByRole("button", { name: "Assign to me" }).click();
  await expect(story.locator(".demo-inbox-row")).toContainText("Assigned");
  await expect(status).toContainText("assigned to you");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await story.getByRole("button", { name: "Tap", exact: true }).click();
  await expect(status).toContainText("Open the referral form");
  await expect(story.getByRole("button", { name: "Pause animation" })).toHaveCount(0);
  await expect(story.getByRole("button", { name: "Tap", exact: true })).toHaveAttribute("aria-pressed", "true");
});
