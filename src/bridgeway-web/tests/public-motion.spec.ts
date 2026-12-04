import { expect, test } from "@playwright/test";

test("the homepage hero is visible during its entrance and skips motion when requested", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".photo-hero");
  const heading = hero.getByRole("heading", { level: 1 });
  const photo = page.locator(".journey-camera img");
  const action = hero.getByRole("link", { name: "Request a walkthrough" });

  await expect(hero.locator(".photo-hero-copy")).toHaveCSS("animation-duration", "0.55s");
  await expect(photo).toHaveCSS("opacity", "1");
  await expect(heading).toHaveCSS("opacity", "1");
  await action.focus();
  await expect(action).toBeFocused();
  await expect(action).toHaveCSS("animation-name", "none");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(hero.locator(".photo-hero-copy")).toHaveCSS("animation-name", "none");
  await expect(photo).toHaveCSS("animation-name", "none");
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
  const exploreLink = page.getByRole("link", { name: "Explore", exact: true });
  const form = page.getByRole("form", { name: "Request a walkthrough" });
  await expect(exploreLink).toHaveCSS("opacity", "1");
  await expect(form).toHaveCSS("opacity", "1");
  await expect(page).toHaveURL(/#walkthrough$/);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".journey-camera img")).toHaveCSS("animation-name", "none");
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
