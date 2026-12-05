import { expect, test } from "@playwright/test";

test("homepage prototype demonstrates the handoff and keeps actions local", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url());
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/ui-lab/homepage");
  await expect(page.getByRole("heading", { name: /Every good connection moves us forward/ })).toBeVisible();
  await expect(page.locator(".public-header")).toBeHidden();
  await expect(page.locator(".site-footer")).toBeHidden();

  await page.getByRole("button", { name: "Toggle component names" }).click();
  for (const component of [
    "01: Animated Beam",
    "02: iPhone Mockup",
    "03: Apple Cards Carousel",
    "04: Liquid Glass Button",
    "05: Interactive Hover Button",
    "06: Blur Fade",
    "07: Animated Icon Toolbar",
  ]) {
    await expect(page.getByLabel(`Component ${component}`)).toBeVisible();
  }

  await page.getByRole("button", { name: "Tap the BridgeWay referral card" }).click();
  await page.locator('input[name="referrer"]').fill("Jordan");
  await page.getByRole("button", { name: "Send a sample referral" }).click();
  await expect(page.getByText("A coordinator can now follow up with care.", { exact: false })).toBeVisible();

  const story = page.getByRole("button", { name: /Care that carries through/ });
  await story.click();
  await expect(page.getByRole("dialog", { name: "Care that carries through" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(apiRequests).toEqual([]);
});

test("homepage prototype fits mobile widths and its mobile navigation works", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ui-lab/homepage");
  await page.getByRole("button", { name: "Open navigation" }).click();
  const menu = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(menu.getByRole("link", { name: "How it works" })).toBeVisible();
  await menu.getByRole("link", { name: "How it works" }).click();
  await expect(page.getByRole("button", { name: "Open navigation" })).toHaveAttribute("aria-expanded", "false");

  for (const width of [320, 375, 390, 428]) {
    await page.setViewportSize({ width, height: 820 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("dashboard prototype interactions only update synthetic local state", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url());
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/ui-lab/dashboard");
  await expect(page.getByRole("heading", { name: "Good morning, Sam" })).toBeVisible();
  await expect(page.getByText("Synthetic data only").first()).toBeVisible();

  const reminderSwitch = page.getByRole("switch", { name: "Follow-up reminders" });
  await expect(reminderSwitch).toHaveAttribute("aria-checked", "true");
  await reminderSwitch.click();
  await expect(reminderSwitch).toHaveAttribute("aria-checked", "false");

  const checkbox = page.getByRole("checkbox", { name: "Highlight follow-ups" });
  await checkbox.click();
  await expect(checkbox).toHaveAttribute("aria-checked", "true");

  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.getByText("Make the first introduction")).toBeVisible();

  await page.getByRole("button", { name: "Open Avery Chen referral details" }).click();
  const referralDialog = page.getByRole("dialog", { name: /Avery Chen/ });
  await expect(referralDialog).toBeVisible();
  await referralDialog.getByRole("button", { name: "Update status" }).click();
  const confirmDialog = page.getByRole("alertdialog", { name: "Update referral status?" });
  await confirmDialog.getByRole("button", { name: "Confirm update" }).click();
  await expect(page.getByRole("row", { name: /Avery Chen/ })).toContainText("In progress");

  await page.getByRole("button", { name: "New referral" }).click();
  await expect(page.getByRole("row", { name: /Taylor Jones/ })).toBeVisible();
  expect(apiRequests).toEqual([]);
});

test("dashboard prototype exposes component names and responsive referral cards", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/ui-lab/dashboard");
  await page.getByRole("button", { name: "Toggle component names" }).click();
  for (const component of [
    "08: Number Ticker",
    "09: Animated List",
    "11: Animated Tabs",
    "12: Animated Copy Button",
    "13: Expanding Sign Out",
    "15: Animated Switch",
    "16: Animated Checkbox",
    "17: Animated Tooltip",
    "18: Stepper",
  ]) {
    await expect(page.getByLabel(`Component ${component}`)).toBeVisible();
  }
  await page.getByRole("button", { name: "Open Avery Chen referral details" }).click();
  await expect(page.getByLabel("Component 10: Morphing Popover")).toBeVisible();
  await page.getByRole("dialog", { name: /Avery Chen/ }).getByRole("button", { name: "Update status" }).click();
  await expect(page.getByLabel("Component 14: Morphing Dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Close referral details" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".referralTable")).toBeHidden();
  await expect(page.getByRole("list", { name: "Recent referrals" })).toBeVisible();
  for (const width of [320, 375, 390, 428]) {
    await page.setViewportSize({ width, height: 820 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
