import { expect, test } from "@playwright/test";

test("workspace operations scope directories and inspection to the selected business", async ({ page }) => {
  const business = (id: string, name: string) => ({ businessId: id, name, acceptReferrals: true, billingExempt: true, billingStatus: "active", cards: 1, taps: 4, referrals: 2 });
  const first = business("one", "Fictional First"), second = business("two", "Fictional Second");
  const writes: string[] = [];
  await page.route("**/api/admin/**", async route => {
    const { pathname } = new URL(route.request().url());
    if (route.request().method() !== "GET") writes.push(pathname);
    if (pathname.endsWith("/session")) return route.fulfill({ json: { ok: true, acceptingGlobally: true } });
    if (pathname.endsWith("/businesses")) return route.fulfill({ json: { businesses: [first, second], totals: { businesses: 2, cards: 2, taps: 8, referrals: 4 } } });
    if (pathname.endsWith("/support-access/referrals")) return route.fulfill({ json: { referrals: [{ receivedDate: "2026-11-03", status: "New" }] } });
    if (pathname.endsWith("/support-access")) return route.fulfill({ json: { expiresAt: new Date(Date.now() + 3600000).toISOString() } });
    if (pathname.endsWith("/support-access/end")) return route.fulfill({ json: { ok: true } });
    const b = pathname.endsWith("/one") ? first : pathname.endsWith("/two") ? second : undefined;
    if (b) {
      const id = b.businessId;
      return route.fulfill({ json: { business: b, offices: [{ id: id + "-office", name: b.name + " Office", active: true }, { id: id + "-closed", name: "Former location", active: false }],
        partners: [{ id: id + "-partner", name: b.name + " Partner", active: true }],
        cards: [{ id: id + "-card", officeId: id + "-office", partnerId: id + "-partner", active: true }], members: [], invitations: [] } });
    }
    return route.fulfill({ json: pathname.endsWith("/activity") ? { activity: [] } : { connected: false } });
  });
  await page.goto("/admin");
  await page.getByRole("button", { name: "Fictional First", exact: true }).click();
  const activation = page.getByRole("region", { name: "Activation checklist" });
  await expect(activation).toContainText("Receiving location: Ready");
  await expect(activation.getByRole("progressbar", { name: "Workspace activation" })).toHaveAttribute("aria-valuenow", "4");
  await expect(activation).toContainText("Activation test: Unavailable");
  await expect(activation).toContainText("Referral intake: Unavailable");
  const tabs = page.getByRole("navigation", { name: "Workspace sections" });
  await tabs.getByRole("button", { name: "Offices" }).click();
  await expect(page.getByRole("row", { name: /Fictional First Office.*Active.*1/ })).toBeVisible();
  await page.getByRole("combobox", { name: "Filter directory status" }).selectOption("inactive");
  await expect(page.getByRole("row", { name: /Former location/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Fictional First Office/ })).toHaveCount(0);
  await tabs.getByRole("button", { name: "Partners" }).click();
  await expect(page.getByRole("row", { name: /Fictional First Partner/ })).toBeVisible();
  await tabs.getByRole("button", { name: "Inspection" }).click();
  await page.getByLabel("Support reason").selectOption("activation");
  await page.getByLabel("Case reference").fill("BW-123");
  await page.getByRole("button", { name: "Start read-only inspection" }).click();
  await expect(page.getByRole("row", { name: "2026-11-03 New" })).toBeVisible();
  await page.getByRole("button", { name: "End inspection" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Support inspection ended." })).toBeVisible();
  await page.locator("#admin-workspace").selectOption("two");
  await expect(page.getByRole("button", { name: "Start read-only inspection" })).toBeVisible();
  await expect(page.getByRole("row", { name: "2026-11-03 New" })).toHaveCount(0);
  await tabs.getByRole("button", { name: "Partners" }).click();
  await expect(page.getByRole("row", { name: /Fictional Second Partner/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Fictional First Partner/ })).toHaveCount(0);
  expect(writes).toEqual(["/api/admin/businesses/one/support-access", "/api/admin/businesses/one/support-access/end"]);
});

for (const amount of [undefined, 0, 50]) {
  test(`finance distinguishes a workspace price of ${amount} from missing revenue`, async ({ page }) => {
    await page.route("**/api/admin/**", async route => {
      const path = new URL(route.request().url()).pathname;
      return route.fulfill({ json: path.endsWith("/session") ? { ok: true, acceptingGlobally: true } :
        path.endsWith("/financial") ? { connected: false } : {
          businesses: [{ businessId: "one", name: "Fictional Practice", billingStatus: "active", monthlyRecurringUsd: amount }],
          totals: { businesses: 1, cards: 0, taps: 0, referrals: 0 },
        } });
    });
    await page.goto("/admin");
    await page.getByRole("button", { name: "Financial", exact: true }).click();
    await expect(page.locator(".admin-finance-primary dd")).toContainText(amount === undefined ? "Unavailable" : `$${amount}`);
  });
}

test("financial anomalies load on demand and retry without exposing Stripe identifiers", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/admin/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/billing-anomalies")) {
      requests++;
      return requests === 1 ? route.fulfill({ status: 503, json: {} }) : route.fulfill({
        json: { anomalies: [{ id: "synthetic-marker", recordedAt: "2026-12-03T15:00:00Z",
          eventType: "invoice.paid", reason: "missing-subscription", liveMode: false }] },
      });
    }
    return route.fulfill({ json: path.endsWith("/session") ? { ok: true } :
      path.endsWith("/businesses") ? { businesses: [], totals: { businesses: 0, cards: 0, taps: 0, referrals: 0 } } :
      { connected: false } });
  });
  await page.goto("/admin");
  await page.getByRole("navigation", { name: "Admin sections", exact: true }).getByRole("button", { name: "Financial", exact: true }).click();
  expect(requests).toBe(0);
  await page.getByText("Stripe events needing review", { exact: true }).click();
  const error = page.getByRole("alert").filter({ hasText: "Billing events are unavailable." });
  await error.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("row", { name: /invoice.paid Test No subscription reference was supplied/ })).toBeVisible();
  await expect(page.getByText("synthetic-marker", { exact: true })).toHaveCount(0);
  expect(requests).toBe(2);
});
