import { expect, test } from "@playwright/test";

test("public chrome adapts on scroll and falls back for increased contrast", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto("/");
  const rail = page.locator('[data-glass="public"]');
  const style = () => rail.evaluate(element => {
    const css = getComputedStyle(element);
    return { radius: css.borderRadius, image: css.backgroundImage, backdrop: css.backdropFilter };
  });
  expect(await style()).toMatchObject({ radius: "0px", image: "none" });
  await page.evaluate(() => window.scrollTo(0, 250));
  await expect(rail).toHaveAttribute("data-scrolled", "");

  const menu = page.getByRole("button", { name: "Open menu" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const disclosure = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(disclosure).toBeVisible();
  await expect.poll(async () => Math.abs((await rail.boundingBox())!.y + (await rail.boundingBox())!.height -
    (await disclosure.boundingBox())!.y)).toBeLessThanOrEqual(2);
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();

  if (browserName === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
    await expect.poll(async () => (await style()).backdrop).toBe("none");
    expect((await style()).image).toBe("none");
  }
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await expect.poll(async () => (await style()).backdrop).toBe("none");
});

for (const width of [390, 1440]) {
  // The bar slides away while reading down and returns on any scroll up (Maven-style);
  // whenever it is showing it sits pinned at the top and takes clicks.
  test(`public chrome stays pinned from top to footer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/");
    const bar = page.locator(".public-header");
    await expect(bar).toHaveCSS("position", "fixed");
    const initial = (await bar.boundingBox())!;
    for (const top of [500, 100000, 160]) {
      await page.evaluate(y => window.scrollTo({ top: y, behavior: "instant" }), top);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      // Scroll up like a reader would until the bar returns. Late layout work on a slow machine can nudge
      // the page down once more, so keep nudging up rather than relying on a single scroll event.
      await expect.poll(async () => {
        await page.evaluate(() => window.scrollBy({ top: -40, behavior: "instant" }));
        return bar.evaluate(element => element.hasAttribute("data-tucked"));
      }, { intervals: [100, 250, 500] }).toBe(false);
      await expect.poll(async () => (await bar.boundingBox())!.y).toBe(initial.y);
      const current = (await bar.boundingBox())!;
      expect(current.y).toBe(initial.y);
      expect(current.height).toBe(initial.height);
      const hit = await bar.evaluate(element => {
        const box = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
      });
      expect(hit).toBe(true);
    }
  });
}

test("platform dock keeps its selection marker and stays a plain bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/admin/**", route => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ json: path.endsWith("/session") ? { ok: true } :
      path.endsWith("/businesses") ? { businesses: [], totals: { businesses: 0, cards: 0, taps: 0, referrals: 0 } } :
      { connected: false } });
  });
  await page.goto("/admin");
  const dock = page.getByRole("navigation", { name: "Primary admin sections" });
  const businesses = dock.getByRole("button", { name: "Business", exact: true });
  const finance = dock.getByRole("button", { name: "Financial" });
  await expect(businesses).toHaveAttribute("aria-current", "page");
  await expect(businesses.locator(".bw-dashboard-indicator")).toHaveCount(1);
  await finance.click();
  await expect(finance).toHaveAttribute("aria-current", "page");
  await expect(finance.locator(".bw-dashboard-indicator")).toHaveCount(1);
  await expect(businesses.locator(".bw-dashboard-indicator")).toHaveCount(0);
  // The dock is a plain white bar: no frosted glass.
  expect(await dock.evaluate(element => getComputedStyle(element).backdropFilter)).toBe("none");
  await expect(page.locator("main canvas")).toHaveCount(0);
});

