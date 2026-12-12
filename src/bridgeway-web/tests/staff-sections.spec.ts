import { expect, test, type Page } from "@playwright/test";

async function workspace(page: Page, role: "Admin" | "Staff" = "Admin") {
  const writes: { path: string; body: unknown }[] = [];
  let name = "Fictional Practice";
  await page.route("**/api/staff/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/staff/", "");
    if (request.method() !== "GET") {
      const body = request.postDataJSON();
      writes.push({ path, body });
      if (path === "business/profile") name = body.name;
      return route.fulfill({ json: path.startsWith("billing/") ? { url: "/sign-in?fixture=billing" } : { ok: true } });
    }
    const data: Record<string, object> = {
      session: { businessId: "workspace-test", role, businesses: [{ businessId: "workspace-test", name, role }] },
      referrals: { referrals: [], limited: false },
      offices: { offices: [{ id: "office-test", name: "Fictional Receiving Office", active: true }] },
      partners: { partners: [{ id: "partner-test", name: "Fictional Partner", active: true }] },
      cards: { cards: [{ id: "card-test", partnerName: "Fictional Partner", officeName: "Fictional Office", url: "https://example.invalid/r/card-test", active: false }] },
      members: { members: [{ id: "member-test", name: "Fictional Member", role: "Staff" }] },
      invitations: { invitations: [] },
      "business/profile": { name, accepting: true, acceptReferrals: true, alertEmail: "office@example.invalid", etag: "profile-v1" },
      billing: { status: "active", configured: true, customerLinked: true, amountUsd: 50, billedLocations: 3, unitAmountUsd: 50, monthlyRecurringUsd: 150 },
      alerts: { enabled: true, recipient: "office@example.invalid", waiting: 0, retrying: 0 },
      analytics: { month: "2026-11", monthLabel: "November 2026", availableMonths: ["2026-11"], total: 5, outcomes: 2, linkOpens: 8,
        trend: [{ month: "2026-10", total: 4, opens: 6, outcomes: 1 }, { month: "2026-11", total: 5, opens: 8, outcomes: 2 }],
        periods: {
          monthOffices: [{ officeId: "office-test", name: "Fictional Receiving Office", total: 5, opens: 8, outcomes: 2 }],
          allTimeOffices: [{ officeId: "office-test", name: "Fictional Receiving Office", total: 9, opens: 14, outcomes: 3 }],
          years: [{ label: "2026", offices: [{ officeId: "office-test", name: "Fictional Receiving Office", total: 9, opens: 14, outcomes: 3 }],
            months: [{ month: "2026-10", total: 4, opens: 6, outcomes: 1 }, { month: "2026-11", total: 5, opens: 8, outcomes: 2 }] }],
        },
        offices: [{ officeId: "partner-test", name: "Fictional Partner", active: true, count: 5, outcomes: 2, opens: 8 }] },
    };
    return route.fulfill({ json: data[path] ?? {} });
  });
  return writes;
}

test("Referrals compose existing status and assignee queries", async ({ page }) => {
  await workspace(page);
  await page.goto("/staff#inbox");
  await page.getByRole("combobox", { name: "Filter by status" }).selectOption("New");
  const matched = page.waitForResponse(response => {
    const { pathname, searchParams } = new URL(response.url());
    return pathname === "/api/staff/referrals" && searchParams.get("status") === "New" && searchParams.get("owner") === "member-test";
  });
  await page.getByRole("combobox", { name: "Filter by assignee" }).selectOption("member-test");
  await matched;
  const officeMatch = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/staff/referrals" && url.searchParams.get("office") === "office-test";
  });
  await page.getByRole("combobox", { name: "Filter by receiving office" }).selectOption("office-test");
  await officeMatch;
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByRole("combobox", { name: "Filter by assignee" })).toHaveValue("");
});

test("Overview exposes exact monthly outcome data and reviews prior intervals", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await workspace(page);
  await page.goto("/staff#overview");
  const activity = page.getByRole("region", { name: "Referral activity", exact: true });
  await expect(activity.locator(".v3-chart-controls output")).toHaveText("Nov 2026 · 5 submissions");
  await page.getByRole("button", { name: "Previous chart interval" }).click();
  await expect(activity.locator(".v3-chart-controls output")).toHaveText("Oct 2026 · 4 submissions");
  await activity.getByText("View chart data").click();
  await expect(activity.getByRole("row", { name: "Oct 2026 4 6 1" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Link opens by partner" })).toContainText("8");
  await page.getByRole("button", { name: "Yearly", exact: true }).click();
  await expect(page.getByLabel("Reporting year")).toHaveValue("2026");
  await page.getByRole("button", { name: "All time", exact: true }).click();
  await expect(page.getByRole("row", { name: "Fictional Receiving Office 9 3 14" })).toBeVisible();
});

test("Network preserves the card destination and inactive card restrictions", async ({ page }) => {
  const writes = await workspace(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (value: string) => localStorage.setItem("__test-clipboard", value) },
    });
  });
  await page.goto("/staff#network");
  await expect(page.getByRole("region", { name: "Referring partners" })).toContainText("Fictional Partner");
  await expect(page.getByRole("button", { name: "Preview referral form" })).toHaveCount(0);
  const copyLink = page.getByRole("button", { name: "Copy link", exact: true });
  await expect(copyLink).toBeVisible();
  await expect(page.getByText("https://example.invalid/r/card-test", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Show .*QR/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Download QR/i })).toHaveCount(0);
  await copyLink.click();
  await expect(page.getByRole("button", { name: "Referral link copied", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("__test-clipboard"))).toBe("https://example.invalid/r/card-test");
  expect(writes).toEqual([]);
});

test("workspace setup steps navigate to real sections and animated filters query the inbox", async ({ page }) => {
  await workspace(page);
  await page.goto("/staff#overview");
  await expect(page.getByRole("heading", { name: "Connect your network" })).toBeVisible();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.getByRole("heading", { name: "Assign NFC referral cards" })).toBeVisible();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.getByRole("heading", { name: "Review incoming referrals" })).toBeVisible();
  await page.getByRole("link", { name: "Open referrals" }).click();
  await expect(page).toHaveURL(/#inbox$/);
  await page.getByText("Partner, date and follow-up filters").click();

  const unresolvedRequest = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/staff/referrals" && url.searchParams.get("unresolved") === "true";
  });
  await page.getByRole("checkbox", { name: "Unresolved only" }).check();
  await unresolvedRequest;
  const attentionRequest = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/staff/referrals" && url.searchParams.get("unresolved") === "true" && url.searchParams.get("attention") === "true";
  });
  await page.getByRole("switch", { name: "Needs attention only" }).check();
  await attentionRequest;
});

test("Billing invokes the existing customer portal contract", async ({ page }) => {
  const writes = await workspace(page);
  await page.goto("/staff#billing");
  await expect(page.getByText("$150.00", { exact: true })).toBeVisible();
  await expect(page.getByText("3 offices × $50.00 per office / month")).toBeVisible();
  await expect(page.getByRole("button", { name: "Subscribe" })).toHaveCount(0); // hidden once a subscription is active
  await page.getByRole("button", { name: "Manage Billing" }).click();
  await expect(page).toHaveURL(/fixture=billing/);
  expect(writes).toEqual([{ path: "billing/portal", body: {} }]);
});

test("Settings preserves profile and alert writes and remains admin-only", async ({ page, context }) => {
  const writes = await workspace(page);
  await page.goto("/staff#settings");
  await page.getByLabel("Business name").fill("Fictional Practice Updated");
  const intake = page.getByRole("switch", { name: "Accept referral requests from our cards." });
  await expect(intake).toBeChecked();
  await intake.press("Space");
  await expect(intake).not.toBeChecked();
  await page.getByRole("button", { name: "Save business profile" }).click();
  await expect(page.getByText("Business settings saved.")).toBeVisible();
  await page.getByRole("button", { name: "Send test alert" }).click();
  await expect(page.getByText("Test alert queued.")).toBeVisible();
  expect(writes).toMatchObject([{ path: "business/profile", body: { name: "Fictional Practice Updated", acceptReferrals: false, etag: "profile-v1" } }, { path: "alerts/test", body: {} }]);
  const staff = await context.newPage();
  await workspace(staff, "Staff");
  await staff.goto("/staff#settings");
  await expect(staff.getByRole("heading", { name: "Referrals", exact: true })).toBeVisible();
  await expect(staff.getByRole("link", { name: "Settings", exact: true })).toHaveCount(0);
});

test("the mobile workspace menu opens as a sheet and restores keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await workspace(page);
  await page.goto("/staff");
  const more = page.getByRole("button", { name: "More", exact: true });
  await more.press("Enter");
  await expect(more).toHaveAttribute("aria-expanded", "true");
  const sheet = page.locator("#staff-workspace-navigation");
  const bounds = await sheet.boundingBox();
  expect(bounds?.width).toBe(390);
  expect((bounds?.y ?? 0) + (bounds?.height ?? 0)).toBe(820);
  await sheet.getByRole("button", { name: "Close workspace menu" }).press("Enter");
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute("aria-expanded", "false");
});

test("collapsed desktop navigation keeps the rail icon-only and avoids horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await workspace(page);
  await page.goto("/staff");
  await page.getByRole("button", { name: "Toggle workspace sidebar" }).click();
  const rail = page.locator("#staff-workspace-navigation");
  await expect(rail.locator(".staff-nav-group-title").first()).toBeHidden();
  expect(await rail.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(await rail.evaluate(element => element.clientWidth));
  await expect(rail.getByRole("link", { name: "Referral inbox", exact: true })).toBeVisible();
});

test("staff see the same overview without owner setup and cannot open the owner-only network", async ({ page }) => {
  await workspace(page, "Staff");
  await page.goto("/staff#overview");
  await expect(page.getByRole("region", { name: "Monthly totals", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Referral activity" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Follow-up" }).getByRole("heading", { name: "Needs attention", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent referrals" })).toBeVisible();
  await expect(page.getByText("No referrals need follow-up right now.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your NFC cards" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Set up your referral network" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Referral network" })).toHaveCount(0);
  await page.goto("/staff#network");
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Network", level: 1 })).toHaveCount(0);
});

test("the workspace rail shows the business's own logo and falls back to BridgeWay's", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await workspace(page, "Staff");
  let logoUrl = "/brand-mark.png";
  await page.route("**/api/staff/business/profile", route => route.fulfill({ json: { name: "Fictional Practice", logoUrl, etag: "profile-v1" } }));
  await page.goto("/staff#overview");
  const brand = page.locator(".staff-sidebar-brand img");
  await expect(brand).toHaveAttribute("src", "/brand-mark.png");
  await expect(brand).toHaveAttribute("alt", "Fictional Practice");

  logoUrl = "/missing-logo.png";
  await page.reload();
  await expect(brand).toHaveAttribute("src", "/brand-logo.png");
  await expect(brand).toHaveAttribute("alt", "BridgeWayRefer");
});

test("switching the Overview period never moves the header controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await workspace(page);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/staff#overview");
    const periods = page.getByRole("group", { name: "Reporting period" });
    await expect(periods).toBeVisible();
    const boxes: string[] = [];
    for (const period of ["Monthly", "Yearly", "All time", "Monthly"]) {
      await periods.getByRole("button", { name: period, exact: true }).click();
      await expect(periods.getByRole("button", { name: period, exact: true })).toHaveAttribute("aria-pressed", "true");
      boxes.push(await page.locator(".v3-report-heading").evaluate(heading => {
        const box = (element: Element | null) => { const r = element!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(","); };
        return [heading, heading.querySelector(".chart-switch"), heading.querySelector(".v3-report-picker")].map(box).join(" | ");
      }));
    }
    expect(new Set(boxes).size, boxes.join(" / ")).toBe(1);
  }
});
