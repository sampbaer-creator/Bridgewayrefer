import type { Page } from "@playwright/test";

// Fictional staff and platform admin API fixtures shared by dashboard tests.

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

export async function staff(page: Page, options: { delayMonth?: string; signedOut?: () => boolean; holdStatusWrite?: Promise<void> } = {}) {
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

function businessFixture(id: string, name: string) {
  return { businessId: id, name, officeName: name + " Main", createdAt: "2026-01-01T00:00:00Z", suspended: false, acceptReferrals: true, billingExempt: false,
    billingStatus: "active", cards: 1, taps: 4, referrals: 2, etag: id + "-etag", alertEmail: "office@example.invalid",
    patientForm: { formHeading: "Request an appointment" } };
}
export async function admin(page: Page, options: { signedOut?: () => boolean } = {}) {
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

