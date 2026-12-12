import { test, expect, type Page, type Route } from "@playwright/test";
import type { Report } from "../lib/api";

const months = ["2026-11", "2026-10", "2026-09", "2026-08"];
function report(month: string): Report {
  const count = Number(month.slice(5));
  return { month, monthLabel: `${month} report`, availableMonths: months, total: count, linkOpens: count * 2,
    referringOffices: 1, previousTotal: count - 1, invalidDates: 0, hasSubmissions: true, outcomes: 0, outcomeLabel: "Completed",
    offices: [{ officeId: "fictional", name: `${month} office`, active: true, count, opens: count * 2, outcomes: 0 }],
    trend: [{ month, total: count, opens: count * 2, outcomes: 0, offices: { fictional: count }, officeOpens: { fictional: count * 2 } }],
  };
}

async function dashboard(page: Page, withReferral = false, refreshedReport?: Report) {
  await page.addInitScript(() => { localStorage.setItem("bridgeway.workspace", "demo-business"); sessionStorage.setItem("bridgeway.testMonth", "2026-11"); });
  // Deliberately ignore analytics cancellation: late responses must also be rejected
  // by request ownership, even if a transport does not honor AbortSignal.
  await page.addInitScript(() => {
    const original = window.fetch;
    window.fetch = (input, init) => String(input).startsWith("/api/staff/analytics")
      ? original(input, { ...init, signal: undefined }) : original(input, init);
  });
  const pending = new Map<string, Route[]>();
  let immediateAnalyticsRequests = 0;
  await page.route("**/api/staff/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/analytics")) {
      const month = url.searchParams.get("month");
      if (month) { pending.set(month, [...pending.get(month) || [], route]); return; }
      const current = immediateAnalyticsRequests++ > 0 && refreshedReport ? refreshedReport : report("2026-11");
      await route.fulfill({ json: withReferral ? { ...current,
        trend: [...months.slice(1).reverse().flatMap(month => report(month).trend), ...current.trend],
      } : current });
    } else if (url.pathname.endsWith("/session")) {
      const businessId = route.request().headers()["x-bridgewayrefer-business"] ?? "demo-business";
      await route.fulfill({ json: { businessId, role: "Admin", businesses: [
        { businessId: "demo-business", name: "Fictional Demo", role: "Admin" },
        { businessId: "other-business", name: "Other Workspace", role: "Admin" },
      ] } });
    }
    else if (url.pathname.endsWith("/referrals")) await route.fulfill({ json: { referrals: withReferral ? [{
      id: "preview-referral", name: "Jordan Lee", email: "jordan@example.invalid", phone: "8015550100",
      partnerName: "Meadow Clinic", status: "New", createdAt: "2026-11-19T00:00:00Z", etag: "preview",
    }] : [], limited: false } });
    else if (url.pathname.endsWith("/history")) await route.fulfill({ json: { history: [] } });
    else if (url.pathname.endsWith("/activity")) await route.fulfill({ json: { activity: [] } });
    else if (url.pathname.endsWith("/doctors")) await route.fulfill({ json: { doctors: [] } });
    else if (url.pathname.endsWith("/partners")) await route.fulfill({ json: { partners: [] } });
    else if (url.pathname.endsWith("/offices")) await route.fulfill({ json: { offices: [] } });
    else if (url.pathname.endsWith("/cards")) await route.fulfill({ json: { cards: [] } });
    else if (url.pathname.endsWith("/members")) await route.fulfill({ json: { members: [] } });
    else if (url.pathname.endsWith("/business/profile")) await route.fulfill({ json: { name: "Fictional Demo", officeName: "Fictional Demo", welcomeText: "", phone: "", logoUrl: "", acceptReferrals: false, billingStatus: "not_configured", monthlyPriceUsd: 50, etag: "fictional" } });
    else if (url.pathname.endsWith("/billing")) await route.fulfill({ json: { amountUsd: 50, interval: "month", status: "not_configured", cancelAtPeriodEnd: false, configured: false, testMode: false, customerLinked: false } });
    else if (url.pathname.endsWith("/invitations")) await route.fulfill({ json: { invitations: [] } });
    else if (url.pathname.endsWith("/test-referrals")) await route.fulfill({ json: { referrals: [], limited: false } });
    else if (url.pathname.endsWith("/alerts")) await route.fulfill({ json: { enabled: false, recipient: "", waiting: 0, retrying: 0 } });
    else throw new Error(`Unexpected staff request: ${url.pathname}`);
  });
  await page.goto("/staff#overview");
  const total = page.locator("#overview .v3-report-metrics .phase-metric").first().locator("strong");
  await expect(total).toHaveText("11");
  const waitForMonth = async (month: string, count = 1) => {
    await expect.poll(() => pending.get(month)?.length || 0).toBe(count);
  };
  const complete = async (month: string, status = 200, index = 0, data?: Report) => {
    const response = page.waitForResponse(r => new URL(r.url()).searchParams.get("month") === month);
    await pending.get(month)![index].fulfill({ status, json: status === 200 ? data ?? report(month) : { error: `${month} unavailable` } });
    await (await response).finished();
    // Let response parsing and React's scheduled update finish before asserting
    // that a superseded response did not alter either results or errors.
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  };
  return { total, pending, waitForMonth, complete };
}

for (const order of ["old-first", "latest-first"] as const) {
  test(`rapid Previous month clicks use the latest selection (${order})`, async ({ page }) => {
    const { total, pending, waitForMonth, complete } = await dashboard(page);
    await page.getByRole("button", { name: "Previous month" }).click();
    await waitForMonth("2026-10");
    // Controls must remain usable while October is still loading.
    await page.getByRole("button", { name: "Previous month" }).click();
    await waitForMonth("2026-09");
    await expect(total).toHaveText("Loading");
    await expect(page.getByLabel("Reporting month")).toHaveValue("2026-09");
    if (order === "old-first") {
      await complete("2026-10");
      await expect(total).toHaveText("Loading");
      const refreshAnalytics = page.getByRole("button", { name: "Refresh numbers" });
      await expect(refreshAnalytics).toBeDisabled();
      await expect(refreshAnalytics).toHaveText("Refreshing…");
      // Focus refresh still runs while the button is disabled. The older request must not release the newer lock.
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
      expect(pending.get("2026-09")).toHaveLength(1);
      await complete("2026-09");
    } else {
      await complete("2026-09");
      await expect(total).toHaveText("9");
      await complete("2026-10");
    }
    await expect(total).toHaveText("9");
    await expect(page.locator("#overview .v3-report-heading p")).toContainText("2026-09 report");
    await expect(page.getByRole("region", { name: "Referring partners" })).toContainText("2026-09 office");
    await expect(page.locator("main .error-message")).toBeEmpty();
  });
}

test("rapid dropdown changes discard stale failures and keep refresh tied to the selected month", async ({ page }) => {
  const { total, waitForMonth, complete } = await dashboard(page);
  await page.getByLabel("Reporting month").selectOption("2026-10");
  await waitForMonth("2026-10");
  await page.getByLabel("Reporting month").selectOption("2026-09");
  await waitForMonth("2026-09");
  await page.getByLabel("Reporting month").selectOption("2026-08");
  await waitForMonth("2026-08");
  await complete("2026-08");
  await complete("2026-10", 503);
  await complete("2026-09");
  await expect(total).toHaveText("8");
  await expect(page.getByLabel("Reporting month")).toHaveValue("2026-08");
  await expect(page.locator("main .error-message")).toBeEmpty();
  await page.getByRole("button", { name: "Refresh numbers" }).click();
  await waitForMonth("2026-08", 2);
  await complete("2026-08", 200, 1);
  await expect(total).toHaveText("8");
});

test("latest-month failures stay visible until a successful retry, despite stale successes", async ({ page }) => {
  const { total, waitForMonth, complete } = await dashboard(page);
  await page.getByLabel("Reporting month").selectOption("2026-10");
  await waitForMonth("2026-10");
  await page.getByLabel("Reporting month").selectOption("2026-09");
  await waitForMonth("2026-09");
  await complete("2026-09", 503);
  await expect(page.locator("main .error-message")).toHaveText("2026-09 unavailable");
  await complete("2026-10");
  await expect(total).toContainText("Unavailable");
  await expect(page.locator("main .error-message")).toHaveText("2026-09 unavailable");
  await page.getByRole("button", { name: "Refresh numbers" }).click();
  await waitForMonth("2026-09", 2);
  await complete("2026-09", 200, 1);
  await expect(total).toHaveText("9");
  await expect(page.locator("main .error-message")).toBeEmpty();
});

test("a current authorization failure clears the dashboard and late reports cannot restore it", async ({ page }) => {
  const { waitForMonth, complete } = await dashboard(page);
  await page.getByLabel("Reporting month").selectOption("2026-10");
  await waitForMonth("2026-10");
  await page.getByLabel("Reporting month").selectOption("2026-09");
  await waitForMonth("2026-09");
  await complete("2026-09", 401);
  await expect(page.getByRole("heading", { name: "Please sign in again" })).toBeVisible();
  await complete("2026-10");
  await expect(page.getByRole("heading", { name: "Please sign in again" })).toBeVisible();
  await expect(page.locator("#overview")).toHaveCount(0);
});

test("refreshed dashboard metrics highlight changed values and preserve their readable total", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const updated = report("2026-11");
  updated.total = 14;
  updated.previousTotal = 13;
  updated.offices = updated.offices.map(office => ({ ...office, count: 14 }));
  updated.trend = updated.trend.map(row => ({ ...row, total: 14, offices: { fictional: 14 } }));
  await dashboard(page, false, updated);
  await page.evaluate(() => { location.hash = "overview"; });
  const metrics = page.getByRole("region", { name: "Monthly totals", exact: true });
  const submissions = metrics.getByRole("heading", { name: "Submissions", exact: true }).locator("..");
  const updateCue = page.locator(".bw-count-update");
  await expect(submissions).toContainText("11");
  // The opening count-up has finished before the later refresh arrives.
  await expect(submissions.locator(".bw-exact-count")).toHaveText("11");
  await expect(updateCue).toHaveCount(0);

  const response = page.waitForResponse(request => new URL(request.url()).pathname.endsWith("/analytics"));
  await page.evaluate(() => {
    const now = Date.now();
    Date.now = () => now + 6 * 60 * 1000;
    window.dispatchEvent(new Event("focus"));
  });
  await response;

  await expect(submissions).toContainText("14");
  await expect(updateCue).toHaveCount(1);
  await expect(submissions.locator(".bw-exact-count")).toHaveText("14");
  await expect(submissions.locator(".bw-count-ticker")).toHaveCount(0);
});

test("Overview activity chart changes views without changing the report and honors reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await dashboard(page);
  await page.evaluate(() => { location.hash = "overview"; });

  const metrics = page.getByRole("region", { name: "Monthly totals", exact: true });
  const chart = page.getByRole("region", { name: "Referral activity", exact: true });
  const linkOpens = metrics.getByRole("heading", { name: "Referral link opens" }).locator("..");
  await expect(linkOpens).toContainText("22");
  const submissions = metrics.getByRole("heading", { name: "Submissions" }).locator("..");
  await expect(submissions).toContainText("11");
  await expect(chart.getByText("11 submissions")).toBeVisible();
  await chart.getByText("View chart data").click();
  for (const [view, mark] of [["Dots", "g.v3-chart-mark circle"], ["Line", ".v3-chart-point"], ["Bars", "g.v3-chart-mark rect"]]) {
    const control = chart.getByRole("button", { name: view });
    await control.click();
    await expect(control).toHaveAttribute("aria-pressed", "true");
    const item = chart.locator(mark).first();
    await expect(item).toBeVisible();
    if (view === "Line") await expect(chart.locator("polyline")).toHaveCount(1);
    expect(await item.evaluate(element => getComputedStyle(element).animationName)).toBe("none");
    await expect(chart.getByText("11 submissions")).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});


test("overview follow-up opens the referral in place and restores focus", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await dashboard(page, true);
  await page.evaluate(() => { location.hash = "overview"; });
  const activity = page.getByRole("region", { name: "Monthly totals", exact: true });
  await expect(activity.getByRole("heading", { name: "Submissions", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Recent activity" })).toHaveCount(0);
  const row = page.getByRole("region", { name: "Needs attention" }).getByRole("button").first();
  await expect(row).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Workspace sections", exact: true })).toBeVisible();
  await expect(activity.locator(".workbench-headline .bw-exact-count")).toHaveText("11");
  await page.screenshot({ path: testInfo.outputPath("staff-overview-desktop.png"), animations: "disabled" });
  await row.click();
  await expect(page.getByRole("dialog", { name: "Jordan Lee" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row).toBeFocused();
  await expect(page).toHaveURL(/#overview$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("navigation", { name: "Workspace sections", exact: true })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const tabs = page.getByRole("navigation", { name: "Primary staff sections" });
  await expect(tabs.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "location");
  const more = tabs.getByRole("button", { name: "More" });
  await more.click();
  await expect(page.getByRole("complementary", { name: "Staff workspace navigation" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();
  await tabs.getByRole("link", { name: "Inbox" }).click();
  await expect(page).toHaveURL(/#inbox$/);
  await expect(tabs.getByRole("link", { name: "Inbox" })).toHaveAttribute("aria-current", "location");
  await tabs.getByRole("link", { name: "Overview" }).click();
  await page.screenshot({ path: testInfo.outputPath("staff-overview-mobile.png"), fullPage: true, animations: "disabled" });
});


test("Overview distinguishes an all-zero report from chart loading", async ({ page }) => {
  await dashboard(page);
  await page.route(/\/api\/staff\/analytics.*[?&]month=2026-10(?:&|$)/, route => {
    const selected = report("2026-10");
    return route.fulfill({ json: { ...selected, total: 0, linkOpens: 0, previousTotal: 0,
      trend: selected.trend.map(month => ({ ...month, total: 0, opens: 0 })),
    } });
  });
  await page.evaluate(() => { location.hash = "overview"; });
  await page.getByLabel("Reporting month").selectOption("2026-10");
  const chart = page.getByRole("region", { name: "Referral activity", exact: true });
  await expect(chart.getByText("No submissions in the months shown")).toBeVisible();
  await expect(chart.getByText("0 submissions")).toBeVisible();
  await expect(chart.locator(".v3-chart-mark, .v3-chart-line")).toHaveCount(0);
});

test("switching workspaces removes the previous report and discards a late result", async ({ page }) => {
  const { waitForMonth, complete, total } = await dashboard(page);
  await page.getByRole("button", { name: "Previous month" }).click();
  await waitForMonth("2026-10");

  let newReport: Route | undefined;
  await page.route("**/api/staff/analytics", async route => {
    if (route.request().headers()["x-bridgewayrefer-business"] === "other-business") newReport = route;
    else await route.fallback();
  });
  await page.locator("#workspace-select").selectOption("other-business");
  await expect.poll(() => Boolean(newReport)).toBe(true);
  await expect(total).toHaveText("Loading");
  await complete("2026-10");
  await expect(total).toHaveText("Loading");

  await newReport!.fulfill({ json: { ...report("2026-11"), total: 27 } });
  await expect(total).toHaveText("27");
});

test("overview numbers count up together and land on their exact totals", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const { waitForMonth, complete } = await dashboard(page);
  // The first count plays while the page loads; a new month plays it again.
  await page.getByRole("button", { name: "Previous month" }).click();
  await waitForMonth("2026-10");
  await complete("2026-10");
  const metrics = page.getByRole("region", { name: "Monthly totals", exact: true });
  await expect(metrics.locator(".bw-count-ticker").first()).toBeAttached();

  // Read every ticker in one frame: each shown value must fit one shared progress through the count.
  const samples = await metrics.evaluate(root => [...root.querySelectorAll(".bw-count-value")].map(count => ({
    shown: Number(count.querySelector(".bw-count-ticker")?.textContent?.replace(/\D/g, "") ?? NaN),
    final: Number(count.querySelector(".sr-only")?.textContent?.replace(/\D/g, "") ?? NaN),
  })).filter(sample => sample.final > 0 && !Number.isNaN(sample.shown)));
  expect(samples.length).toBeGreaterThan(1);
  const low = Math.max(...samples.map(({ shown, final }) => (shown - .5) / final));
  const high = Math.min(...samples.map(({ shown, final }) => (shown + .5) / final));
  expect(low).toBeLessThanOrEqual(high);

  await expect(metrics.locator(".bw-count-ticker")).toHaveCount(0);
  await expect(metrics.getByRole("heading", { name: "Submissions", exact: true }).locator("..").locator(".bw-exact-count")).toHaveText("10");
  await expect(metrics.getByRole("heading", { name: "Referral link opens" }).locator("..").locator(".bw-exact-count")).toHaveText("20");
});

test("old Analytics links open the Overview, which has no separate Analytics page", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await dashboard(page);
  await page.evaluate(() => { location.hash = "office-report"; });
  await expect(page).toHaveURL(/#overview$/);
  await expect(page.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Monthly totals", exact: true })).toContainText("11");
  await expect(page.getByRole("region", { name: "Referral activity", exact: true }).getByText("11 submissions")).toBeVisible();
  await expect(page.getByRole("region", { name: "Referring partners" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Workspace sections", exact: true }).getByRole("link", { name: "Analytics" })).toHaveCount(0);
});

