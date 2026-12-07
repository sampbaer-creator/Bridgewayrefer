import { expect, test, type Page } from "@playwright/test";

// Regression coverage for the December 2026 staff and platform admin UI/UX audit (BW-01 to BW-22).
// All data is fictional. Pointer checks use real mouse input: keyboard-only activation missed BW-14.

const months = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
function trend(end: string, zeroOutcomes: boolean) {
  return months.slice(0, months.indexOf(end) + 1).map((month, i) => ({
    month, total: 3 + (i % 5), opens: 6 + (i % 7), outcomes: zeroOutcomes ? 0 : i % 3,
    offices: { "partner-a": 2 }, officeOpens: { "partner-a": 4 },
  }));
}
function report(month: string) {
  const rows = trend(month, month === "2026-12");
  const current = rows.at(-1)!;
  return {
    month, monthLabel: new Date(month + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
    availableMonths: ["2026-12", "2026-11", "2026-10"], total: current.total, linkOpens: current.opens, referringOffices: 2,
    previousTotal: rows.at(-2)!.total, invalidDates: 0, hasSubmissions: true, outcomes: current.outcomes, outcomeLabel: "Completed referrals",
    offices: [{ officeId: "partner-a", name: "Fictional Family Dentistry", active: true, count: 4, opens: 9, outcomes: current.outcomes }],
    trend: rows,
    periods: {
      monthOffices: [{ officeId: "office-a", name: "Fictional Main Office", total: current.total, opens: current.opens, outcomes: current.outcomes }],
      allTimeOffices: [{ officeId: "office-a", name: "Fictional Main Office", total: 60, opens: 110, outcomes: 14 }],
      years: [{ label: "2025", offices: [], months: [{ month: "2025-12", total: 2, opens: 3, outcomes: 1 }] },
        { label: "2026", offices: [{ officeId: "office-a", name: "Fictional Main Office", total: 58, opens: 107, outcomes: 13 }], months: rows }],
    },
  };
}
const referrals = ["Avery", "Jordan", "Riley", "Casey"].map((first, i) => ({
  id: `ref-${i}`, name: `${first} Example`, firstName: first, lastName: "Example", email: `p${i}@example.invalid`, phone: "555-0100",
  notes: "", doctorCode: "card-a", doctorName: "Fictional Main Office", partnerName: "Fictional Family Dentistry", officeId: "office-a",
  status: "New", createdAt: `2026-12-0${i + 1}T15:00:00Z`, etag: `etag-${i}`,
}));

async function staff(page: Page, options: { delayMonth?: string; signedOut?: () => boolean; holdStatusWrite?: Promise<void> } = {}) {
  const writes: string[] = [];
  await page.addInitScript(() => {
    localStorage.setItem("bridgeway.workspace", "ws-a");
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => undefined } });
  });
  await page.route("**/api/staff/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/staff/", "");
    if (options.signedOut?.()) return route.fulfill({ status: 401, json: { error: "signed out" } });
    if (request.method() !== "GET") {
      writes.push(path);
      if (options.holdStatusWrite && path.startsWith("referrals/")) await options.holdStatusWrite;
      return route.fulfill({ json: { ok: true } });
    }
    if (path === "session") return route.fulfill({ json: { businessId: request.headers()["x-bridgewayrefer-business"] ?? "ws-a", role: "Admin", testMode: true,
      account: { name: "Fictional Coordinator", email: "coord@example.invalid", provider: "Google" },
      businesses: [{ businessId: "ws-a", name: "Fictional Dental Studio", role: "Admin" }, { businessId: "ws-b", name: "Fictional Orthodontics", role: "Admin" }] } });
    if (path === "analytics") {
      const month = url.searchParams.get("month") || "2026-12";
      if (month === options.delayMonth) await new Promise(resolve => setTimeout(resolve, 1500));
      return route.fulfill({ json: report(month) });
    }
    if (path === "referrals") return route.fulfill({ json: { referrals, limited: false, totals: { byStatus: { New: 4 }, needsAttention: 4 } } });
    if (/cards\/.+\/preview/.test(path)) return route.fulfill({ json: { officeName: "Fictional Main Office", welcomeText: "Welcome", accepting: true } });
    const data: Record<string, unknown> = {
      offices: { offices: [{ id: "office-a", name: "Fictional Main Office", active: true }] },
      partners: { partners: [{ id: "partner-a", name: "Fictional Family Dentistry", active: true }] },
      cards: { cards: [{ id: "card-a", partnerName: "Fictional Family Dentistry", officeName: "Fictional Main Office", url: "https://example.invalid/r/card-a", active: true }] },
      members: { members: [{ id: "member-a", name: "Fictional Coordinator", email: "coord@example.invalid", role: "Staff", etag: "m1" }] },
      invitations: { invitations: [] },
      "business/profile": { name: "Fictional Dental Studio", accepting: true, acceptReferrals: true, alertEmail: "office@example.invalid", etag: "p1" },
      billing: { status: "active", configured: true, customerLinked: true, amountUsd: 50, billedLocations: 3, unitAmountUsd: 50, monthlyRecurringUsd: null },
      alerts: { enabled: true, recipient: "office@example.invalid", waiting: 0, retrying: 0 },
    };
    return route.fulfill({ json: data[path] ?? {} });
  });
  return writes;
}

const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

test.describe("staff dashboard", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("BW-14: an empty chart never intercepts pointer input around it", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#office-report");
    await page.getByRole("tab", { name: "Completed referrals" }).click();
    const chart = page.getByRole("region", { name: "Referral activity", exact: true });
    await expect(chart.getByText("No completed referrals in the months shown")).toBeVisible();

    const empty = await box(page, ".bw-chart-empty");
    const plot = await box(page, ".v3-chart-plot-frame");
    expect(empty.x).toBeGreaterThanOrEqual(plot.x - 1);
    expect(empty.y).toBeGreaterThanOrEqual(plot.y - 1);
    expect(empty.x + empty.width).toBeLessThanOrEqual(plot.x + plot.width + 1);
    expect(empty.y + empty.height).toBeLessThanOrEqual(plot.y + plot.height + 1);

    for (const target of ["#report-month", ".v3-chart-metric-tabs button", ".v3-chart-data summary"]) {
      await page.locator(target).first().scrollIntoViewIfNeeded();
      const area = await box(page, target);
      const hit = await page.evaluate(([x, y]) => {
        const element = document.elementFromPoint(x, y);
        return element !== null && element.closest(".bw-chart-empty") === null;
      }, [area.x + area.width / 2, area.y + area.height / 2]);
      expect(hit, target).toBe(true);
    }

    await page.goto("/staff#overview");
    await page.locator("a.bw-metric-link").scrollIntoViewIfNeeded();
    const link = await box(page, "a.bw-metric-link");
    await page.mouse.click(link.x + link.width / 2, link.y + link.height / 2);
    await expect(page).toHaveURL(/#inbox$/);
    await page.getByText("Partner, date and follow-up filters").click();
    await expect(page.getByRole("switch", { name: "Needs attention only" })).toBeChecked();
  });

  test("BW-10: the empty chart offers a series that has activity", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#office-report");
    await page.getByRole("tab", { name: "Completed referrals" }).click();
    await page.getByRole("button", { name: /Show submissions \(\d+ across all months shown\)/ }).click();
    await expect(page.getByRole("tab", { name: "Submissions" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".bw-chart-empty")).toHaveCount(0);
  });

  test("BW-01/02: month changes never show question marks and the chart table lists every series", async ({ page }) => {
    await staff(page, { delayMonth: "2026-11" });
    await page.goto("/staff#overview");
    const metrics = page.getByRole("region", { name: "Monthly workspace metrics", exact: true });
    await expect(metrics.locator(".phase-metric").first().locator("strong")).toHaveText("4");
    await page.locator("#overview-month").selectOption("2026-11");
    await expect(page.locator(".v3-overview-heading p")).toHaveText("Nov 2026 · Mountain Time");
    for (const strong of await metrics.locator(".phase-metric strong").all()) await expect(strong).not.toContainText("?");
    await expect(metrics.locator(".phase-metric").first().locator("strong")).toHaveText("Loading");
    await expect(metrics.locator(".phase-metric").first().locator("strong")).toHaveText("3");

    // On Analytics the chart starts on the selected report month, not on the first month of the trend window.
    await page.goto("/staff#office-report");
    await expect(page.locator(".v3-chart-controls output")).toContainText("Nov 2026");
    await page.getByText("View chart data").click();
    await expect(page.locator(".v3-chart-table thead th")).toHaveText(["Period", "Submissions", "Referral link opens", "Completed referrals"]);
  });

  test("BW-19: billing shows readable placeholders instead of question marks", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#billing");
    const price = page.locator(".billing-price");
    await expect(price.locator("strong")).toContainText("Unavailable");
    await expect(price).not.toContainText("?");
  });

  test("BW-13: Analytics period controls and content stay in place and the subtitle follows the period", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#office-report");
    await expect(page.locator(".v3-report-heading .chart-switch button")).toHaveCount(3);
    await expect(page.locator(".v3-activity-panel")).toBeVisible();
    const measure = async () => ({
      buttons: await page.locator(".v3-report-heading .chart-switch button").evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().x)),
      heading: (await box(page, "#report-title")).y,
    });
    const start = await measure();
    const subtitles: Record<string, string> = { Monthly: "December 2026 · Mountain Time", Yearly: "2026 · Mountain Time", "All time": "All time · Mountain Time" };
    for (const period of ["Yearly", "All time", "Monthly"]) {
      await page.getByRole("button", { name: period, exact: true }).click();
      await expect(page.locator(".v3-report-heading p")).toHaveText(subtitles[period]);
      const now = await measure();
      now.buttons.forEach((x, i) => expect(Math.abs(x - start.buttons[i])).toBeLessThanOrEqual(2));
      expect(Math.abs(now.heading - start.heading)).toBeLessThanOrEqual(2);
    }
  });

  test("BW-22: Analytics uses one name for completed referrals and one partner table", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#office-report");
    const analytics = page.locator("#office-report");
    await expect(analytics.getByRole("heading", { name: "Completed referrals" })).toBeVisible();
    await expect(analytics).not.toContainText(/first completions|outcomes recorded/i);
    await expect(page.getByRole("region", { name: "Referring partners" }).locator("table")).toHaveCount(1);
    await expect(page.getByRole("region", { name: "Referring partners" }).locator("tfoot")).toContainText("Total");
  });

  test("BW-05/08/16: sections share a heading baseline, focus their heading and drop other sections' feedback", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#network");
    await page.getByRole("button", { name: "Copy link", exact: true }).click();
    await expect(page.getByRole("button", { name: "Referral link copied" })).toBeVisible();
    const tops: number[] = [];
    for (const [link, title] of [["Referral inbox", "Referrals"], ["Analytics", "Analytics"], ["Referral network", "Network"], ["Billing", "Billing"], ["Settings", "Settings"], ["#staff-access", "Team"]]) {
      // Team is opened from the account menu; its hash route is the same entry point.
      if (link.startsWith("#")) await page.evaluate(hash => { window.location.hash = hash; }, link);
      else await page.getByRole("link", { name: link, exact: true }).first().click();
      const heading = page.getByRole("heading", { name: title, level: 1 });
      await expect(heading).toBeFocused();
      tops.push((await heading.boundingBox())!.y);
      await expect(page.getByRole("status").filter({ hasText: "copied" })).toHaveCount(0);
    }
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
  });

  test("BW-07: browser Back closes the patient preview and keeps the workspace", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#network");
    await page.getByRole("button", { name: "Preview referral form" }).click();
    const preview = page.getByRole("dialog", { name: "Patient form preview" });
    await expect(preview).toBeVisible();
    await page.goBack();
    await expect(preview).toHaveCount(0);
    await expect(page).toHaveURL(/\/staff#network$/);
    await expect(page.getByRole("heading", { name: "Network", level: 1 })).toBeVisible();
  });

  test("BW-18: saving one referral locks only that row", async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await staff(page, { holdStatusWrite: held });
    await page.goto("/staff#inbox");
    const statuses = page.locator("select.staff-referral-status");
    await expect(statuses).toHaveCount(4);
    await statuses.nth(1).selectOption("Contacted");
    await expect(statuses.nth(1)).toBeDisabled();
    for (const index of [0, 2, 3]) await expect(statuses.nth(index)).toBeEnabled();
    release();
    await expect(statuses.nth(1)).toBeEnabled();
  });

  test("BW-20: the workspace dropdown does not cover the Overview link", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#overview");
    const select = await box(page, "#workspace-select");
    const overview = await box(page, '.staff-sidebar-nav a[href="#overview"]');
    const groupTitle = await box(page, ".staff-sidebar-nav .staff-nav-group-title");
    expect(select.y + select.height).toBeLessThanOrEqual(groupTitle.y);
    expect(groupTitle.y + groupTitle.height).toBeLessThanOrEqual(overview.y);
  });

  test("BW-10: inbox received dates use Mountain Time like the reports", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#inbox");
    await page.getByText("Partner, date and follow-up filters").click();
    await expect(page.getByLabel("Received from (Mountain Time)")).toBeVisible();
    await expect(page.getByLabel("Received to (Mountain Time)")).toBeVisible();
  });

  test("BW-06/11: sign-in returns to the section and Sign out stays hidden while signed out", async ({ page }) => {
    let signedOut = true;
    await staff(page, { signedOut: () => signedOut });
    await page.goto("/staff#office-report");
    await expect(page.getByRole("heading", { name: "Please sign in again" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
    signedOut = false;
    await page.goto("/staff");
    await expect(page).toHaveURL(/\/staff#office-report$/);
    await expect(page.getByRole("heading", { name: "Analytics", level: 1 })).toBeVisible();
  });
});

test.describe("staff dashboard on iPhone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("BW-21: inbox filters are readable and the queue link is a full touch target", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#inbox");
    for (const select of await page.locator("#inbox .staff-inbox-controls select").all()) {
      expect((await select.boundingBox())!.width).toBeGreaterThanOrEqual(150);
    }
    await page.getByRole("navigation", { name: "Primary staff sections" }).getByRole("link", { name: "Overview" }).click();
    await page.locator("a.bw-metric-link").scrollIntoViewIfNeeded();
    expect((await box(page, "a.bw-metric-link")).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

function businessFixture(id: string, name: string) {
  return { businessId: id, name, officeName: name + " Main", createdAt: "2026-01-01T00:00:00Z", suspended: false, acceptReferrals: true, billingExempt: false,
    billingStatus: "active", cards: 1, taps: 4, referrals: 2, etag: id + "-etag", alertEmail: "office@example.invalid",
    patientForm: { formHeading: "Request an appointment" } };
}
async function admin(page: Page, options: { signedOut?: () => boolean } = {}) {
  const writes: string[] = [];
  const one = businessFixture("one", "Fictional Dental Studio"), two = businessFixture("two", "Fictional Orthodontics");
  await page.route("**/api/auth/providers", route => route.fulfill({ json: { google: true } }));
  await page.route("**/api/admin/**", async route => {
    const { pathname } = new URL(route.request().url());
    if (options.signedOut?.()) return route.fulfill({ status: 401, json: { error: "signed out" } });
    if (route.request().method() !== "GET") { writes.push(pathname); return route.fulfill({ json: { ok: true } }); }
    if (pathname.endsWith("/session")) return route.fulfill({ json: { ok: true, acceptingGlobally: true, smtpConfigured: true, stripeConfigured: true } });
    if (pathname.endsWith("/businesses")) return route.fulfill({ json: { businesses: [one, two], totals: { businesses: 2, cards: 2, taps: 8, referrals: 4 } } });
    if (pathname.endsWith("/activity")) return route.fulfill({ json: { activity: [{ id: "a1", createdAt: "2026-12-04T15:00:00Z", actor: "Fictional Admin", action: "card-issued" }] } });
    if (pathname.includes("/preview")) return route.fulfill({ json: { officeName: "Fictional Main", welcomeText: "Welcome", accepting: true } });
    const business = pathname.endsWith("/one") ? one : pathname.endsWith("/two") ? two : undefined;
    if (business) {
      const id = business.businessId;
      return route.fulfill({ json: { business, offices: [{ id: id + "-office", name: business.name + " Main", active: true }],
        partners: [{ id: id + "-partner", name: "Fictional Partner", active: true }],
        cards: [{ id: id + "-card", officeId: id + "-office", partnerId: id + "-partner", partnerName: "Fictional Partner", officeName: business.name + " Main", url: "https://example.invalid/r/" + id, active: true, taps: 3, referrals: 1 }],
        members: [], invitations: [] } });
    }
    return route.fulfill({ json: pathname.endsWith("/financial") ? { connected: false } : {} });
  });
  return writes;
}

test.describe("platform admin", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("BW-06/17: sections and workspace panels survive reload, Back and Forward", async ({ page }) => {
    await admin(page);
    await page.goto("/admin");
    const rail = page.locator(".admin-nav-group");
    await rail.getByRole("button", { name: "Financial", exact: true }).click();
    await expect(page).toHaveURL(/\/admin#financial$/);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Financial overview", level: 1 })).toBeVisible();

    await rail.getByRole("button", { name: "Businesses", exact: true }).click();
    await page.getByRole("button", { name: "Fictional Dental Studio", exact: true }).first().click();
    await page.getByRole("navigation", { name: "Workspace sections" }).getByRole("button", { name: "Activity", exact: true }).click();
    await expect(page).toHaveURL(/\/admin#workspace\/one\/activity$/);
    await page.reload();
    await expect(page.getByText("card issued")).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/admin#workspace\/one\/cards$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Businesses", level: 1 })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("heading", { name: "Fictional Dental Studio", level: 1 })).toBeVisible();
  });

  test("BW-07/17: browser Back closes the card preview and stays in the admin console", async ({ page }) => {
    await admin(page);
    await page.goto("/admin#workspace/one/cards");
    await page.getByRole("button", { name: "Preview patient form" }).click();
    const preview = page.getByRole("dialog", { name: "Patient form preview" });
    await expect(preview).toBeVisible();
    await page.goBack();
    await expect(preview).toHaveCount(0);
    await expect(page).toHaveURL(/\/admin#workspace\/one\/cards$/);
  });

  test("BW-15: patient form drafts survive workspace tabs and leaving asks first", async ({ page }) => {
    await admin(page);
    await page.goto("/admin#workspace/one/patient");
    const heading = page.getByLabel("Form heading");
    await heading.fill("Unsaved heading");
    const tabs = page.getByRole("navigation", { name: "Workspace sections" });
    await tabs.getByRole("button", { name: "People", exact: true }).click();
    await tabs.getByRole("button", { name: "Patient form", exact: true }).click();
    await expect(heading).toHaveValue("Unsaved heading");

    await page.locator("#admin-workspace").selectOption("two");
    const prompt = page.getByRole("dialog", { name: "Discard unsaved patient form changes?" });
    await prompt.getByRole("button", { name: "Keep editing" }).click();
    await expect(page.locator("#admin-workspace")).toHaveValue("one");
    await expect(heading).toHaveValue("Unsaved heading");

    await page.locator("#admin-workspace").selectOption("two");
    await prompt.getByRole("button", { name: "Discard changes" }).click();
    await expect(page).toHaveURL(/#workspace\/two\/patient$/);
    await expect(heading).toHaveValue("Request an appointment");
  });

  test("BW-09: intake, suspension and billing mode confirm before writing", async ({ page }) => {
    const writes = await admin(page);
    await page.goto("/admin#workspace/one/settings");
    for (const [button, title] of [["Turn intake off", "Turn intake off for Fictional Dental Studio?"], ["Suspend business", "Suspend Fictional Dental Studio?"], ["Mark billing exempt", "Mark Fictional Dental Studio billing exempt?"]]) {
      await page.getByRole("button", { name: button, exact: true }).click();
      const dialog = page.getByRole("dialog", { name: title });
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole("button", { name: button, exact: true })).toBeFocused();
    }
    expect(writes).toEqual([]);
    await page.getByRole("button", { name: "Turn intake off", exact: true }).click();
    await page.getByRole("dialog", { name: "Turn intake off for Fictional Dental Studio?" }).getByRole("button", { name: "Turn intake off" }).click();
    await expect.poll(() => writes).toEqual(["/api/admin/businesses/one"]);
  });

  test("BW-11/06: the admin sign-in screen matches staff provider buttons and returns to the section", async ({ page }) => {
    let signedOut = true;
    await admin(page, { signedOut: () => signedOut });
    await page.goto("/admin#financial");
    await expect(page.getByRole("heading", { name: "Platform admin sign-in" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
    const microsoft = page.getByRole("link", { name: "Sign in with Microsoft" });
    const google = page.getByRole("link", { name: "Sign in with Google" });
    await expect(microsoft).toHaveAttribute("href", "/admin/login");
    await expect(google).toHaveAttribute("href", "/staff/login?flow=admin&provider=google");
    const [first, second] = [(await microsoft.boundingBox())!, (await google.boundingBox())!];
    expect(Math.abs(first.width - second.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(first.height - second.height)).toBeLessThanOrEqual(1);
    expect(second.y).toBeGreaterThan(first.y + first.height);
    signedOut = false;
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin#financial$/);
    await expect(page.getByRole("heading", { name: "Financial overview", level: 1 })).toBeVisible();
  });
});

test.describe("background visibility", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const washAlpha = (page: Page) => page.evaluate(() => {
    const main = document.querySelector("[data-workspace-material='glass']")!;
    const match = getComputedStyle(main, "::before").backgroundImage.match(/rgba?\([^)]*\)/);
    const parts = match ? match[0].replace(/rgba?\(|\)/g, "").split(/[ ,/]+/).filter(Boolean) : [];
    return parts.length > 3 ? Number(parts[3]) : 1;
  });

  test("the account menu slider changes how much of the photo shows and persists per device", async ({ page }) => {
    await staff(page);
    await page.goto("/staff#overview");
    await expect(page.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
    const defaultAlpha = await washAlpha(page);
    expect(defaultAlpha).toBeCloseTo(0.38, 2);

    await page.getByRole("button", { name: /account menu/ }).click();
    const slider = page.getByRole("slider", { name: "Background visibility" });
    await slider.fill("80");
    await expect(page.locator(".account-menu-panel output")).toHaveText("80%");
    expect(await washAlpha(page)).toBeLessThan(defaultAlpha);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
    await expect.poll(() => washAlpha(page)).toBeCloseTo(0.16, 2);

    await page.goto("/staff#settings");
    const appearance = page.getByRole("region", { name: "Appearance" });
    await expect(appearance.getByRole("slider", { name: "Background visibility" })).toHaveValue("80");
    await appearance.getByRole("button", { name: "Reset" }).click();
    await expect(appearance.getByRole("slider", { name: "Background visibility" })).toHaveValue("25");
    await expect.poll(() => washAlpha(page)).toBeCloseTo(0.38, 2);
  });

  test("the saved setting also applies to the platform admin console", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("bridgeway.backgroundVisibility", "100"));
    await admin(page);
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Businesses", level: 1 })).toBeVisible();
    await expect.poll(() => washAlpha(page)).toBeCloseTo(0.08, 2);
  });
});
