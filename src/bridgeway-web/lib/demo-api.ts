import type { Referral, ReferralActivity, ReferralHistory, Report } from "./api";
import { addDemoSubmission, readDemoCard, readDemoDashboard, readDemoSubmissions, writeDemoCard, writeDemoDashboard, type DemoSubmission } from "./demo-card";
import { DEMO_CARD_PATH, DEMO_PATH, DEMO_REQUEST_SENT, DEMO_SETUP_PATH } from "./demo";
import { isOverdue } from "./follow-up";

/**
 * Answers API calls from memory on every /demo page, so visitors use the real dashboard, referral form, sales page and
 * setup page with sample data. Nothing is sent to the server. Referrals and partners, with any changes, are kept on this
 * device by lib/demo-card.ts so the demo carries on between pages; everything else starts over on a refresh. Every name
 * here is fictional.
 */

const DAY = 86400000, HOUR = 3600000;
const WORKSPACE = "demo";
const ME = "Dana Mitchell";
const loadedAt = Date.now();
const iso = (time: number) => new Date(time).toISOString();
const daysAgo = (days: number) => iso(loadedAt - days * DAY);
const monthOf = (value: string) => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "America/Denver" }).format(new Date(value)).slice(0, 7);
const dateOf = (value: string | number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver" }).format(new Date(value));
const monthLabel = (month: string) => new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(month + "-15T12:00:00Z"));
const tag = () => "demo-" + Math.random().toString(36).slice(2, 10);

type Partner = { id: string; name: string; active: boolean; etag: string };
type Office = { id: string; name: string; active: boolean; etag: string };
const partners: Partner[] = ["Canyon Family Dental", "Ridgeview Pediatrics", "Summit Physical Therapy", "Harbor Chiropractic"]
  .map((name, i) => ({ id: `demo-partner-${i + 1}`, name, active: true, etag: tag() }));
const offices: Office[] = ["Main Office", "Northside Office"].map((name, i) => ({ id: `demo-office-${i + 1}`, name, active: true, etag: tag() }));
let members = [
  { id: "demo-member-1", name: ME, email: "dana@example.invalid", role: "Admin", etag: tag() },
  { id: "demo-member-2", name: "Luis Reyes", email: "luis@example.invalid", role: "Staff", etag: tag() },
  { id: "demo-member-3", name: "Priya Kapoor", email: "priya@example.invalid", role: "Staff", etag: tag() },
];
let invitations: { id: string; email: string; role: string; state: string; expiresAt: string; etag: string }[] = [];
const cardCodes = ["7f3a2c91", "b04e6d18", "3c9a51f7", "e28d0b46"];
const cards = partners.map((partner, i) => ({ id: cardCodes[i], partnerId: partner.id, partnerName: partner.name, officeId: offices[i % 2].id, officeName: offices[i % 2].name, active: true, etag: tag() }));
const design = readDemoCard();
const profile = {
  name: design.name, officeName: offices[0].name, welcomeText: "Share a few details and our team will be in touch.", phone: "(555) 010-0199", logoUrl: design.logo ?? "",
  acceptReferrals: true, suspended: false, alertEmail: "frontdesk@example.invalid", billingStatus: "active", monthlyPriceUsd: 50, etag: tag(),
};

const history: Record<string, ReferralHistory[]> = {};
const activity: Record<string, ReferralActivity[]> = {};
const referrals: Referral[] = [];

type Seed = {
  name: string; partner: number; service: string; status: string; owner: number | null; received: number;
  outreach?: [string, string, number, string?]; next?: [string, number]; resolved?: number; reason?: string; notes?: string;
};
/** Times are in days before now, so the demo always looks current. A follow-up in the past is overdue. */
function add(seed: Seed) {
  const n = referrals.length + 1, id = `ref-demo-${String(n).padStart(4, "0")}`;
  const [firstName, lastName] = seed.name.split(" ");
  const owner = seed.owner === null ? undefined : members[seed.owner];
  const card = cards[seed.partner];
  const reached = seed.outreach?.[1] === "reached";
  activity[id] = seed.outreach ? [{
    id: `activity-${n}`, kind: seed.outreach[0] as ReferralActivity["kind"], outcome: seed.outreach[1] as ReferralActivity["outcome"],
    body: seed.outreach[3] ?? "", actor: owner?.name ?? ME, occurredAt: daysAgo(seed.outreach[2]), createdAt: daysAgo(seed.outreach[2]),
  }] : [];
  history[id] = [];
  if (owner) history[id].push({ kind: "assignment", ownerName: owner.name, actor: ME, changedAt: daysAgo(seed.received * .95) });
  if (reached) history[id].push({ kind: "status", status: "Contacted", actor: owner?.name ?? ME, changedAt: daysAgo(seed.outreach![2]) });
  if (!["New", "Contacted"].includes(seed.status)) history[id].push({ kind: "status", status: seed.status, reason: seed.reason ?? null, actor: owner?.name ?? ME, changedAt: daysAgo(seed.resolved ?? seed.outreach![2] * .9) });
  referrals.push({
    id, name: seed.name, firstName, lastName, email: `${firstName}.${lastName}@example.invalid`.toLowerCase(), phone: `(555) 010-${String(100 + n % 100).padStart(4, "0")}`,
    notes: seed.notes ?? "", doctorCode: card.id, doctorName: card.officeName, cardId: card.id, partnerId: card.partnerId, partnerName: card.partnerName, officeId: card.officeId,
    ownerId: owner?.id, ownerName: owner?.name, serviceType: seed.service, status: seed.status, createdAt: daysAgo(seed.received),
    updatedAt: daysAgo(seed.resolved ?? Math.min(seed.received, seed.outreach?.[2] ?? seed.received)),
    nextAction: seed.next?.[0] ?? "", nextActionAt: seed.next ? daysAgo(-seed.next[1]) : null,
    resolvedAt: seed.resolved === undefined ? null : daysAgo(seed.resolved), closeReason: seed.reason ?? null,
    lastOutreachAt: seed.outreach ? daysAgo(seed.outreach[2]) : null, lastOutreachKind: seed.outreach?.[0] ?? null, lastOutreachOutcome: seed.outreach?.[1] ?? null,
    lastReachedAt: reached ? daysAgo(seed.outreach![2]) : null, etag: tag(),
  });
}

const open: Seed[] = [
  { name: "Olivia Bennett", partner: 0, service: "New patient exam", status: "New", owner: null, received: .06, notes: "Mornings are best for a call." },
  { name: "Marcus Hale", partner: 1, service: "Consultation", status: "New", owner: null, received: .4 },
  { name: "Avery Lindqvist", partner: 0, service: "Cleaning", status: "New", owner: 1, received: 1.8, outreach: ["call", "voicemail", .9, "Left a message with our number."], next: ["Call back", -.1] },
  { name: "Sofia Ramirez", partner: 2, service: "Evaluation", status: "Contacted", owner: 1, received: 3.2, outreach: ["call", "reached", 2.1, "Wants an afternoon visit. Checking her schedule."], next: ["Offer two afternoon times", 1] },
  { name: "Noah Whitfield", partner: 1, service: "New patient exam", status: "Contacted", owner: 2, received: 5, outreach: ["text", "reached", 3.4, "Asked for new patient forms."], next: ["Confirm forms arrived", -.6] },
  { name: "Isabella Chen", partner: 0, service: "Consultation", status: "Scheduled", owner: 0, received: 6.3, outreach: ["call", "reached", 5.2, "Booked with the Main Office."], next: ["Visit", 3] },
  { name: "Theo Granger", partner: 3, service: "Evaluation", status: "Scheduled", owner: 2, received: 8.1, outreach: ["email", "reached", 6.7, "Confirmed by email."], next: ["Visit", 2] },
];
open.forEach(add);

// Past months: a fixed sequence, slightly busier over time.
let state = 20261228;
const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
const firsts = ["Jordan", "Riley", "Casey", "Quinn", "Taylor", "Jamie", "Drew", "Reese", "Skyler", "Parker", "Emerson", "Rowan", "Hayden", "Morgan", "Elliot", "Nina", "Caleb", "Maya", "Owen", "Leah"];
const lasts = ["Porter", "Caldwell", "Brooks", "Aldridge", "Hughes", "Walsh", "Keller", "Nolan", "Dawson", "Jensen", "Foster", "Sutton", "Vance", "Turner", "Marsh", "Okafor"];
for (let received = 9.5; received < 185; received += 1.2 + random() * (1 + received / 120)) {
  const taken = Math.min(received - 1, 3 + random() * 6), closed = random() < .16;
  const resolved = received - taken;
  add({
    name: `${pick(firsts)} ${pick(lasts)}`, partner: pick([0, 0, 0, 1, 1, 2, 2, 3]), service: pick(["New patient exam", "Consultation", "Cleaning", "Evaluation"]),
    status: closed ? "Closed" : "Completed", owner: pick([0, 1, 2]), received, resolved,
    outreach: [pick(["call", "text", "email"]), closed ? "no_answer" : "reached", resolved + taken * .6, closed ? "No reply after three tries." : "Picked a visit time."],
    reason: closed ? pick(["No response", "Chose another provider"]) : undefined,
  });
}

/** Carry on from an earlier page of the same demo. */
type Saved = { referrals: Referral[]; partners: Partner[]; history: typeof history; activity: typeof activity };
const saved = readDemoDashboard() as Partial<Saved> | undefined;
if (Array.isArray(saved?.referrals) && Array.isArray(saved.partners) && saved.history && saved.activity) {
  referrals.splice(0, referrals.length, ...saved.referrals); partners.splice(0, partners.length, ...saved.partners);
  Object.assign(history, saved.history); Object.assign(activity, saved.activity);
}

/** Requests sent from a sample card, including ones sent from another tab since the last call. */
function addSubmissions() {
  for (const s of readDemoSubmissions()) {
    const id = "ref-" + s.id;
    if (referrals.some(r => r.id === id)) continue;
    const card = cards.find(c => c.id === s.cardId) ?? cards[0];
    activity[id] = []; history[id] = [];
    referrals.unshift({
      id, name: `${s.firstName} ${s.lastName}`, firstName: s.firstName, lastName: s.lastName, email: s.email, phone: s.phone, notes: s.notes, serviceType: s.serviceType,
      doctorCode: card.id, doctorName: card.officeName, cardId: card.id, partnerId: card.partnerId, partnerName: card.partnerName, officeId: card.officeId,
      status: "New", createdAt: s.createdAt, updatedAt: s.createdAt, nextAction: "", nextActionAt: null, resolvedAt: null, closeReason: null,
      lastOutreachAt: null, lastOutreachKind: null, lastOutreachOutcome: null, lastReachedAt: null, etag: tag(),
    });
  }
}

const done = (status: string) => ["Completed", "Won", "Closed"].includes(status);
const needsAttention = (r: Referral) => !done(r.status) && (r.status === "New" || !r.ownerId || isOverdue(r));
/** Card taps: every referral started with one, plus people who looked and did not submit. */
const opensFor = (submissions: number, partner: number) => submissions * 2 + (submissions ? partner + 1 : 0);

function report(requested: string | null): Report {
  const today = dateOf(Date.now());
  const months: string[] = [];
  for (let i = 5, [year, month] = today.split("-").map(Number); i >= 0; i--) months.push(new Date(Date.UTC(year, month - 1 - i, 1)).toISOString().slice(0, 7));
  // In the first days of a month, open on the full month before it.
  const fallback = Number(today.slice(8)) < 10 ? months[4] : months[5];
  const month = requested && months.includes(requested) ? requested : fallback;
  const completed = (r: Referral) => r.status === "Completed" && r.resolvedAt ? monthOf(r.resolvedAt) : "";
  const received = new Map(referrals.map(r => [r.id, monthOf(r.createdAt)]));
  const count = (key: "partnerId" | "officeId", id: string, included: string[]) => {
    const rows = referrals.filter(r => r[key] === id);
    return { total: rows.filter(r => included.includes(received.get(r.id)!)).length, outcomes: rows.filter(r => included.includes(completed(r))).length };
  };
  const partnerMonth = (m: string) => partners.map((p, i) => { const { total, outcomes } = count("partnerId", p.id, [m]); return { id: p.id, total, outcomes, opens: opensFor(total, i) }; });
  const trend = months.map(m => {
    const rows = partnerMonth(m), sum = (key: "total" | "outcomes" | "opens") => rows.reduce((t, row) => t + row[key], 0);
    return { month: m, total: sum("total"), outcomes: sum("outcomes"), opens: sum("opens"), offices: Object.fromEntries(rows.map(row => [row.id, row.total])), officeOpens: Object.fromEntries(rows.map(row => [row.id, row.opens])) };
  });
  const officeRows = (included: string[]) => offices.map(office => ({
    officeId: office.id, name: office.name, ...count("officeId", office.id, included),
    opens: included.reduce((t, m) => t + partnerMonth(m).reduce((s, row, i) => s + (cards[i]?.officeId === office.id ? row.opens : 0), 0), 0),
  }));
  const index = months.indexOf(month), selected = trend[index];
  return {
    month, monthLabel: monthLabel(month), availableMonths: [...months].reverse(), total: selected.total, linkOpens: selected.opens, outcomes: selected.outcomes,
    outcomeLabel: "Completed requests this month", hasSubmissions: true, referringOffices: partners.length, previousTotal: trend[index - 1]?.total ?? 0, invalidDates: 0, trend,
    offices: partners.map((p, i) => { const row = partnerMonth(month)[i]; return { officeId: p.id, name: p.name, active: p.active, count: row.total, opens: row.opens, outcomes: row.outcomes }; }),
    periods: {
      monthOffices: officeRows([month]), allTimeOffices: officeRows(months),
      years: [...new Set(months.map(m => m.slice(0, 4)))].reverse().map(label => ({ label, offices: officeRows(months.filter(m => m.startsWith(label))), months: trend.filter(row => row.month.startsWith(label)).map(({ month: m, total, opens, outcomes }) => ({ month: m, total, opens, outcomes })) })),
    },
  };
}

function search(params: URLSearchParams) {
  const get = (key: string) => params.get(key) ?? "";
  const q = get("q").toLowerCase(), today = dateOf(Date.now());
  const matches = referrals.filter(r => {
    if (q && !`${r.name} ${r.email} ${r.phone} ${r.partnerName}`.toLowerCase().includes(q)) return false;
    if (get("partner") && r.partnerId !== get("partner")) return false;
    if (get("office") && r.officeId !== get("office")) return false;
    if (get("owner") && (get("owner") === "unassigned" ? r.ownerId : r.ownerId !== get("owner"))) return false;
    if (get("from") && dateOf(r.createdAt) < get("from")) return false;
    if (get("to") && dateOf(r.createdAt) > get("to")) return false;
    if (get("unresolved") && done(r.status)) return false;
    if (get("attention") && !needsAttention(r)) return false;
    if (get("due")) {
      if (done(r.status) || !r.nextActionAt) return false;
      const due = dateOf(r.nextActionAt);
      if (get("due") === "overdue" ? !isOverdue(r) : get("due") === "today" ? due !== today : due <= today) return false;
    }
    return true;
  });
  const byStatus: Record<string, number> = {};
  for (const r of matches) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
  const rows = matches.filter(r => !get("status") || r.status === get("status"))
    .sort((a, b) => get("due") ? a.nextActionAt!.localeCompare(b.nextActionAt!) : b.createdAt.localeCompare(a.createdAt));
  const start = Number(get("cursor")) || 0, next = start + 100 < rows.length ? String(start + 100) : undefined;
  return { referrals: rows.slice(start, start + 100), limited: !!next, nextCursor: next, totals: start ? null : { byStatus, needsAttention: referrals.filter(needsAttention).length } };
}

type Result = { status: number; body: unknown };
const ok = (body: unknown = { ok: true }): Result => ({ status: 200, body });
const fail = (error: string, status = 400): Result => ({ status, body: { error } });

function writeReferral(r: Referral, action: string, body: Record<string, unknown>): Result {
  const now = iso(Date.now()), text = (key: string) => String(body[key] ?? "").trim();
  if (action === "notify") return ok();
  const saved = () => { r.updatedAt = now; r.etag = tag(); };
  if (action === "assignment") {
    const owner = members.find(m => m.id === body.ownerId);
    r.ownerId = owner?.id; r.ownerName = owner?.name;
    history[r.id].push({ kind: "assignment", ownerName: owner?.name ?? null, unassigned: !owner, actor: ME, changedAt: now });
    saved(); return ok();
  }
  if (action === "follow-up") {
    if (body.nextActionAt && !text("nextAction")) return fail("Describe the next action before setting a deadline.");
    r.nextAction = text("nextAction"); r.nextActionAt = body.nextActionAt ? String(body.nextActionAt) : null;
    saved(); return ok();
  }
  if (action === "activity") {
    const kind = text("kind") as ReferralActivity["kind"], outcome = (body.outcome || null) as ReferralActivity["outcome"];
    activity[r.id].push({ id: "activity-" + text("clientId"), kind, outcome, body: text("body"), actor: ME, occurredAt: now, createdAt: now });
    let statusChanged = false;
    if (kind !== "note") {
      r.lastOutreachAt = now; r.lastOutreachKind = kind; r.lastOutreachOutcome = outcome;
      if (outcome === "reached") {
        r.lastReachedAt = now;
        if (r.status === "New") { r.status = "Contacted"; statusChanged = true; history[r.id].push({ kind: "status", status: "Contacted", actor: ME, changedAt: now }); }
      }
      saved();
    }
    return ok({ ok: true, statusChanged });
  }
  const status = text("status"), reason = text("closeReason");
  if (status === "Closed" && !reason) return fail("Add a reason for closing this referral.");
  r.resolvedAt = done(status) ? (done(r.status) && r.resolvedAt) || now : null;
  r.status = status; r.closeReason = status === "Closed" ? reason : null;
  if (done(status)) r.nextActionAt = null;
  history[r.id].push({ kind: "status", status, reason: r.closeReason, actor: ME, changedAt: now });
  saved(); return ok();
}

function route(method: string, url: URL, body: Record<string, unknown>): Result {
  if (url.pathname.startsWith("/api/admin/onboarding")) return salesRoute(method, decodeURIComponent(url.pathname.split("/")[4] ?? ""), body);
  if (url.pathname.startsWith("/api/sales/requests")) return requestsRoute(method, decodeURIComponent(url.pathname.split("/")[4] ?? ""), body);
  if (url.pathname.startsWith("/api/onboarding/")) return setupRoute(url.pathname.split("/")[3], body);
  if (url.pathname === "/api/referrals") return sendRequest(body);
  if (url.pathname === "/api/link-opens") return ok();
  const path = url.pathname.replace(/^\/api\/staff\//, ""), [area, rawId = "", action = ""] = path.split("/"), id = decodeURIComponent(rawId);
  const read = method === "GET";
  switch (area) {
    case "session": return ok({ ok: true, businessId: WORKSPACE, role: "Admin", platformAdmin: false, account: { name: ME, email: members[0].email, provider: "Google" }, businesses: [{ businessId: WORKSPACE, name: profile.name, role: "Admin" }] });
    case "analytics": return ok(report(url.searchParams.get("month")));
    case "referrals": {
      if (!id) return ok(search(url.searchParams));
      const referral = referrals.find(r => r.id === id);
      if (!referral) return fail("Not found.", 404);
      if (read) return ok(action === "history" ? { history: history[id] } : { activity: activity[id] });
      return writeReferral(referral, action, body);
    }
    case "partners":
      if (!read) partners.push({ id: tag(), name: String(body.name), active: true, etag: tag() });
      return ok({ partners });
    case "cards": {
      if (action === "preview") {
        const card = cards.find(c => c.id === id) ?? cards[0];
        return ok({ officeName: card.officeName, partnerName: card.partnerName, businessName: profile.name, welcomeText: profile.welcomeText, phone: profile.phone, logoUrl: profile.logoUrl, accepting: true });
      }
      return ok({ cards: cards.map(card => ({ ...card, url: `${window.location.origin}${DEMO_CARD_PATH}?card=${card.id}` })) });
    }
    case "members":
      if (!read) members = members.filter(m => m.id !== id);
      return ok({ members });
    case "invitations":
      if (method === "DELETE") invitations = invitations.filter(i => i.id !== id);
      if (method === "POST") {
        invitations = [...invitations, { id: tag(), email: String(body.email), role: "Staff", state: "Pending", expiresAt: iso(Date.now() + 7 * DAY), etag: tag() }];
        return ok({ inviteUrl: window.location.origin + DEMO_PATH });
      }
      return ok({ invitations });
    case "offices":
      return ok({ offices: offices.map(office => ({ ...office })) });
    case "business":
      if (!read) {
        for (const key of ["name", "welcomeText", "phone", "logoUrl", "alertEmail"] as const) profile[key] = String(body[key] ?? "");
        profile.acceptReferrals = body.acceptReferrals === true; profile.etag = tag();
      }
      return ok({ ...profile, accepting: profile.acceptReferrals });
    case "billing":
      if (!read) return fail("Billing opens in Stripe on a real account. It is turned off in the demo.");
      return ok({ plan: "workspace", amountUsd: 50, configuredUnitAmountUsd: 50, unitAmountUsd: 50, monthlyRecurringUsd: 100, billedLocations: 2, interval: "month", status: "active", billingExempt: false, renewalAt: iso(loadedAt + 12 * DAY + HOUR), cancelAtPeriodEnd: false, configured: true, testMode: false, customerLinked: true });
    case "alerts":
      if (!read) return fail("Emails are turned off in the demo.");
      return ok({ enabled: true, recipient: profile.alertEmail, waiting: 0, retrying: 0, smtpConfigured: true, failed: 0, stalled: 0 });
    default: return fail("This is not part of the demo.", 404);
  }
}

/** The sales page and the customer setup page. */
type Customer = { businessId: string; name: string; ownerName?: string; ownerEmail: string; plan: string; status: string; createdAt: string; linkExpiresAt?: string; ownerSignedIn: boolean; canIssueLink: boolean; discounted?: boolean; priceLabel?: string; readyToEngrave?: boolean; cardRequest?: { material: string; quantity: number; partners?: string[] } };
const LIST_PRICES: Record<string, number> = { workspace: 50, "managed-calling": 400 };
function priceLabel(plan: string, price: number, months: number | null) {
  const list = LIST_PRICES[plan] ?? LIST_PRICES.workspace, amount = price === 0 ? "Free" : `$${price}/month`;
  if (price === list) return amount;
  return months ? `${amount} for the first ${months} months, then $${list}/month` : amount;
}
const customers: Customer[] = [
  { businessId: "demo-customer-1", name: "Lakeside Orthodontics", ownerName: "Hannah Osei", ownerEmail: "hannah@example.invalid", plan: "workspace", status: "Link opened", createdAt: daysAgo(1), linkExpiresAt: daysAgo(-13), ownerSignedIn: false, canIssueLink: true },
  { businessId: "demo-customer-2", name: "Pine Street Dental", ownerName: "Marco Silva", ownerEmail: "marco@example.invalid", plan: "workspace", status: "Awaiting payment", createdAt: daysAgo(3), linkExpiresAt: daysAgo(-11), ownerSignedIn: true, canIssueLink: true, cardRequest: { material: "wood", quantity: 6, partners: ["Canyon Family Dental", "Ridgeview Pediatrics"] } },
  { businessId: "demo-customer-3", name: "Summit Heating & Air", ownerName: "Grace Liu", ownerEmail: "grace@example.invalid", plan: "managed-calling", status: "Link expired", createdAt: daysAgo(18), linkExpiresAt: daysAgo(4), ownerSignedIn: false, canIssueLink: true },
  { businessId: "demo-customer-4", name: "Willow Family Clinic", ownerName: "Ben Adeyemi", ownerEmail: "ben@example.invalid", plan: "workspace", status: "Owner account connected", createdAt: daysAgo(26), ownerSignedIn: true, canIssueLink: false, readyToEngrave: true, cardRequest: { material: "metal", quantity: 10, partners: ["Harbor Chiropractic"] } },
];
/** The sample link carries what the salesperson typed after the #, which browsers do not send to the server. */
function setupLink(details: Record<string, string | undefined>) {
  const known = Object.entries(details).filter((entry): entry is [string, string] => !!entry[1]);
  return `${window.location.origin}${DEMO_SETUP_PATH}#${new URLSearchParams(known)}`;
}
function salesRoute(method: string, id: string, body: Record<string, unknown>): Result {
  if (method === "GET") return ok({ customers, config: { listPrices: { workspace: LIST_PRICES.workspace, managedCalling: LIST_PRICES["managed-calling"] }, stripe: true, managedCalling: true, email: true, identity: true } });
  if (id) {
    const customer = customers.find(c => c.businessId === id);
    if (!customer) return fail("Customer not found.", 404);
    customer.status = "Waiting to start"; customer.linkExpiresAt = daysAgo(-14);
    return ok({ businessId: id, email: "demo", link: setupLink({ business: customer.name, owner: customer.ownerName, plan: customer.plan, price: customer.priceLabel }) });
  }
  const text = (key: string) => String(body[key] ?? "").trim() || undefined;
  const plan = text("plan") ?? "workspace", discounted = typeof body.monthlyPriceUsd === "number";
  const label = priceLabel(plan, discounted ? body.monthlyPriceUsd as number : LIST_PRICES[plan], typeof body.discountMonths === "number" ? body.discountMonths : null);
  const businessId = tag();
  customers.unshift({ businessId, name: text("businessName") ?? "Setup invitation", ownerName: text("ownerName"), ownerEmail: text("ownerEmail") ?? "", plan, status: "Waiting to start", createdAt: iso(Date.now()), linkExpiresAt: daysAgo(-14), ownerSignedIn: false, canIssueLink: true, discounted, priceLabel: label });
  return ok({ businessId, email: "demo", link: setupLink({ business: text("businessName"), owner: text("ownerName"), industry: text("industry"), plan, price: label }) });
}

const requests = [
  { id: "demo-request-1", etag: tag(), contacted: false, name: "Priya Raman", businessName: "Cedar Pediatric Dentistry", email: "priya@example.invalid", phone: "(555) 010-0142", notes: "", createdAt: daysAgo(0) },
  { id: "demo-request-2", etag: tag(), contacted: false, name: "Owen Brandt", businessName: "Brandt Plumbing", email: "owen@example.invalid", phone: "(555) 010-0177", notes: "Mornings are best.", createdAt: daysAgo(2) },
  { id: "demo-request-3", etag: tag(), contacted: true, name: "Leah Fontaine", businessName: "Harbor Oral Surgery", email: "leah@example.invalid", phone: "(555) 010-0119", notes: "", createdAt: daysAgo(6) },
];
function requestsRoute(method: string, id: string, body: Record<string, unknown>): Result {
  if (method === "GET") return ok({ requests });
  const request = requests.find(r => r.id === id);
  if (!request) return fail("This request is no longer here. Refresh the list.", 404);
  if (typeof body.contacted === "boolean") request.contacted = body.contacted;
  for (const key of ["name", "businessName", "email", "phone", "notes"] as const) if (typeof body[key] === "string") request[key] = body[key].trim();
  request.etag = tag();
  return ok({ ...request });
}

let setupSignedIn = false, setupDone = false;
function setupRoute(action: string, body: Record<string, unknown>): Result {
  const shared = new URLSearchParams(window.location.hash.slice(1)), get = (key: string) => shared.get(key)?.slice(0, 120) || undefined;
  const plan = get("plan") === "managed-calling" ? "managed-calling" : "workspace";
  const label = get("price") ?? priceLabel(plan, LIST_PRICES[plan], null), free = label === "Free", businessName = get("business") ?? readDemoCard().name;
  if (action === "invite") return ok({ state: "ready", businessName, plan, priceLabel: label, free });
  if (action === "demo-sign-in") { setupSignedIn = true; return ok(); }
  if (action === "demo-sign-out") { setupSignedIn = false; return ok(); }
  if (!setupSignedIn) return fail("Please sign in.", 401);
  if (action === "checkout") {
    const details = body.details as { businessName?: string; material?: string } | undefined;
    if (details?.businessName) writeDemoCard({ ...readDemoCard(), name: details.businessName.slice(0, 40), material: details.material ?? "wood" });
    setupDone = true;
    return ok({ active: true });
  }
  return ok({ businessName, ownerName: get("owner") ?? ME, industry: get("industry") ?? "healthcare", signedInAs: "you@example.invalid", plan, priceLabel: label, free, status: setupDone ? "active" : "awaiting_payment", paymentConfirmed: false });
}

/** The referral form a sample card opens. The event tells the page to show the next step. */
function sendRequest(body: Record<string, unknown>): Result {
  const text = (key: string) => String(body[key] ?? "").trim();
  const submission: DemoSubmission = { id: text("submissionId"), cardId: text("code"), createdAt: iso(Date.now()), firstName: text("firstName"), lastName: text("lastName"), email: text("email"), phone: text("phone"), serviceType: text("serviceType"), notes: text("notes") };
  addDemoSubmission(submission);
  window.dispatchEvent(new Event(DEMO_REQUEST_SENT));
  return ok();
}

try { localStorage.removeItem(`bridgeway:referral-read:${WORKSPACE}`); } catch { /* Storage is optional. */ }

export function demoResponse(path: string, options: RequestInit): Result {
  addSubmissions();
  const body = typeof options.body === "string" ? JSON.parse(options.body) as Record<string, unknown> : {};
  const method = (options.method ?? "GET").toUpperCase(), url = new URL(path, window.location.origin);
  const result = route(method, url, body);
  if (method !== "GET" && result.status === 200 && /^\/api\/staff\/(referrals|partners)\b/.test(url.pathname)) writeDemoDashboard({ referrals, partners, history, activity } satisfies Saved);
  // A copy, as a network response would be, so React sees every change.
  return structuredClone(result);
}
