export type LocalPreviewRole = "staff" | "admin";

const workspaceId = "preview-redwood-dental";
const workspaceName = "Redwood Family Dental";

type PreviewReferral = Record<string, unknown> & { id: string; status: string; etag: string };
const day = 86400000;
const ago = (days: number) => new Date(Date.now() - days * day).toISOString();
const owners = [
  { ownerId: "preview-member-1", ownerName: "Taylor Morgan" },
  { ownerId: "preview-member-2", ownerName: "Sam Lee" },
  {},
];
const partners = [
  { partnerId: "preview-partner-1", partnerName: "Canyon Family Dental", cardId: "preview-card-1", doctorCode: "preview-card-1" },
  { partnerId: "preview-partner-2", partnerName: "Maple Orthodontics", cardId: "preview-card-2", doctorCode: "preview-card-2" },
];
// [first, last, partner, owner, service, status, received days ago, last outreach, resolved days ago, close reason, follow-up due in days]
const seed: [string, string, number, number, string, string, number, [string, string, number]?, number?, string?, number?][] = [
  ["Olivia", "Bennett", 0, 2, "New patient consultation", "New", 0.2],
  ["Liam", "Anderson", 1, 0, "Orthodontic consultation", "New", 2, ["call", "no_answer", 1], undefined, undefined, -1],
  ["Avery", "Morgan", 0, 1, "New patient consultation", "New", 1],
  ["Sofia", "Ramirez", 0, 0, "Endodontic consultation", "Contacted", 4, ["text", "reached", 2], undefined, undefined, 1],
  ["Noah", "Wilson", 1, 1, "Orthodontic consultation", "Scheduled", 6, ["call", "reached", 3], undefined, undefined, 2],
  ["Isabella", "Chen", 0, 0, "Implant consultation", "Scheduled", 9, ["email", "reached", 4]],
  ["Mason", "Brooks", 0, 1, "Endodontic consultation", "Completed", 14, ["call", "reached", 10], 3],
  ["Emma", "Patel", 1, 0, "Orthodontic consultation", "Completed", 18, ["email", "reached", 12], 6],
  ["Lucas", "Hill", 0, 0, "Implant consultation", "Closed", 20, ["call", "reached", 9], 4, "Chose another provider"],
  ["Ella", "Kim", 1, 1, "New patient consultation", "Closed", 60, ["call", "no_answer", 45], 40, "Duplicate referral"],
];
const previewActivity: Record<string, Record<string, unknown>[]> = {};
const previewHistory: Record<string, Record<string, unknown>[]> = {};
const referrals: PreviewReferral[] = seed.map(([first, last, partner, owner, service, status, received, outreach, resolved, reason, due], index) => {
  const id = `ref-preview-${String(index + 1).padStart(4, "0")}`;
  const createdAt = ago(received);
  previewActivity[id] = outreach ? [{ id: `activity-preview-${index}`, kind: outreach[0], outcome: outreach[1], body: outreach[1] === "reached" ? "Discussed next steps." : "No response. Try again tomorrow.", actor: (owners[owner] as { ownerName?: string }).ownerName ?? "Taylor Morgan", occurredAt: ago(outreach[2]), createdAt: ago(outreach[2]) }] : [];
  previewHistory[id] = status === "New" ? [] : [{ kind: "status", status, reason: reason ?? null, actor: "Taylor Morgan", changedAt: ago(resolved ?? Math.max(0.5, (outreach?.[2] ?? 1) - 0.5)) }];
  return {
    id, name: `${first} ${last}`, firstName: first, lastName: last,
    email: `${first.toLowerCase()}@example.invalid`, phone: `(555) 010-${String(100 + index).padStart(4, "0")}`, notes: index === 0 ? "Interested in a new-patient consultation." : "",
    doctorName: "Main Office", officeId: "preview-office-1", ...partners[partner], ...owners[owner],
    serviceType: service, postalCode: "84043", status, createdAt, updatedAt: ago(resolved ?? Math.min(received, outreach?.[2] ?? received)),
    nextAction: due !== undefined ? "Call back" : undefined, nextActionAt: due !== undefined ? new Date(Date.now() + due * day).toISOString() : null,
    resolvedAt: resolved !== undefined ? ago(resolved) : null, closeReason: reason ?? null,
    lastOutreachAt: outreach ? ago(outreach[2]) : null, lastOutreachKind: outreach?.[0] ?? null, lastOutreachOutcome: outreach?.[1] ?? null,
    lastReachedAt: outreach?.[1] === "reached" ? ago(outreach[2]) : null,
    etag: "preview-referral-v1",
  };
});
const terminal = (status: string) => ["Completed", "Won", "Closed"].includes(status);
type WriteResult = { status: number; body: unknown };
/** Local preview keeps board moves and contact logs in memory until the dev server restarts. Nothing reaches the API. */
export function handleLocalPreviewWrite(role: LocalPreviewRole, method: string, pathname: string, body: Record<string, unknown>): WriteResult | undefined {
  if (role === "admin") return handleCrmWrite(method, pathname, body);
  if (role !== "staff") return undefined;
  const match = /^\/api\/staff\/referrals\/([^/]+)(\/activity)?$/.exec(pathname);
  if (!match) return undefined;
  const referral = referrals.find(r => r.id === decodeURIComponent(match[1]));
  if (!referral) return { status: 404, body: { error: "Not found." } };
  if (body.etag !== referral.etag) return { status: 409, body: { error: "This record changed. Refresh and try again." } };
  const now = new Date().toISOString(), bump = () => { referral.etag = "preview-referral-" + Math.random().toString(36).slice(2, 10); referral.updatedAt = now; };
  if (!match[2] && method === "PATCH") {
    const status = String(body.status ?? ""), reason = String(body.closeReason ?? "").trim();
    if (!["New", "Contacted", "Scheduled", "Completed", "Closed"].includes(status)) return { status: 400, body: { error: "Choose a valid referral status." } };
    if (status === "Closed" && !reason) return { status: 400, body: { error: "Add a reason for closing this referral." } };
    const wasTerminal = terminal(referral.status);
    referral.status = status;
    referral.resolvedAt = terminal(status) ? (wasTerminal && referral.resolvedAt ? referral.resolvedAt : now) : null;
    referral.closeReason = status === "Closed" ? reason : null;
    if (terminal(status)) referral.nextActionAt = null;
    (previewHistory[referral.id] ??= []).push({ kind: "status", status, reason: status === "Closed" ? reason : null, actor: "Taylor Morgan", changedAt: now });
    bump();
    return { status: 200, body: { ok: true } };
  }
  if (match[2] && method === "POST") {
    const kind = String(body.kind ?? ""), outcome = body.outcome ? String(body.outcome) : null, text = String(body.body ?? "").trim();
    if (!["call", "text", "email", "note"].includes(kind) || (kind === "note" ? !text : !outcome)) return { status: 400, body: { error: "Please check the contact details." } };
    const id = "activity-" + String(body.clientId ?? Math.random());
    const list = previewActivity[referral.id] ??= [];
    if (list.some(entry => entry.id === id)) return { status: 200, body: { ok: true, duplicate: true } };
    list.push({ id, kind, outcome, body: text, actor: "Taylor Morgan", occurredAt: now, createdAt: now });
    let statusChanged = false;
    if (kind !== "note") {
      referral.lastOutreachAt = now; referral.lastOutreachKind = kind; referral.lastOutreachOutcome = outcome;
      if (outcome === "reached") {
        referral.lastReachedAt = now;
        if (referral.status === "New") { referral.status = "Contacted"; statusChanged = true; (previewHistory[referral.id] ??= []).push({ kind: "status", status: "Contacted", actor: "Taylor Morgan", changedAt: now }); }
      }
      bump();
    }
    return { status: 200, body: { ok: true, statusChanged } };
  }
  return undefined;
}

const business = {
  businessId: workspaceId,
  name: workspaceName,
  createdAt: "2026-08-15T12:00:00Z",
  suspended: false,
  archived: false,
  officeName: "Redwood Main Office",
  acceptReferrals: true,
  intakeOpen: true,
  billingExempt: false,
  billingStatus: "active",
  plan: "workspace",
  monthlyPriceUsd: 50,
  monthlyRecurringUsd: 50,
  hasStripeSubscription: false,
  alertEmail: "office@example.invalid",
  cards: 2,
  taps: 21,
  referrals: 8,
  etag: "preview-business-v1",
};

const staffReport = {
  month: "2026-11",
  monthLabel: "November 2026",
  availableMonths: ["2026-11", "2026-10"],
  total: 8,
  outcomes: 3,
  outcomeLabel: "Completed requests this month",
  hasSubmissions: true,
  linkOpens: 21,
  referringOffices: 2,
  previousTotal: 6,
  invalidDates: 0,
  trend: [
    { month: "2026-10", total: 6, opens: 16, outcomes: 2 },
    { month: "2026-11", total: 8, opens: 21, outcomes: 3 },
  ],
  offices: [
    { officeId: "preview-partner-1", name: "Canyon Family Dental", active: true, count: 5, opens: 13, outcomes: 2 },
    { officeId: "preview-partner-2", name: "Maple Orthodontics", active: true, count: 3, opens: 8, outcomes: 1 },
  ],
  periods: {
    monthOffices: [
      { officeId: "preview-partner-1", name: "Canyon Family Dental", total: 5, opens: 13, outcomes: 2 },
      { officeId: "preview-partner-2", name: "Maple Orthodontics", total: 3, opens: 8, outcomes: 1 },
    ],
    allTimeOffices: [
      { officeId: "preview-partner-1", name: "Canyon Family Dental", total: 14, opens: 36, outcomes: 6 },
      { officeId: "preview-partner-2", name: "Maple Orthodontics", total: 9, opens: 24, outcomes: 4 },
    ],
    years: [{
      label: "2026",
      offices: [
        { officeId: "preview-partner-1", name: "Canyon Family Dental", total: 14, opens: 36, outcomes: 6 },
        { officeId: "preview-partner-2", name: "Maple Orthodontics", total: 9, opens: 24, outcomes: 4 },
      ],
      months: [
        { month: "2026-10", total: 6, opens: 16, outcomes: 2 },
        { month: "2026-11", total: 8, opens: 21, outcomes: 3 },
      ],
    }],
  },
};

const partnerRows = [
  { id: "preview-partner-1", name: "Canyon Family Dental", active: true, etag: "preview-v1" },
  { id: "preview-partner-2", name: "Maple Orthodontics", active: true, etag: "preview-v1" },
];

const officeRows = [
  { id: "preview-office-1", name: "Redwood Main Office", active: true, etag: "preview-v1" },
];

const cardRows = [
  { id: "preview-card-1", partnerId: "preview-partner-1", partnerName: "Canyon Family Dental", officeId: "preview-office-1", officeName: "Redwood Main Office", active: true, etag: "preview-v1", url: "https://example.invalid/r/preview-card-1" },
  { id: "preview-card-2", partnerId: "preview-partner-2", partnerName: "Maple Orthodontics", officeId: "preview-office-1", officeName: "Redwood Main Office", active: true, etag: "preview-v1", url: "https://example.invalid/r/preview-card-2" },
];

function staffPreview(pathname: string): unknown {
  if (pathname === "/api/staff/session") {
    return {
      ok: true,
      businessId: workspaceId,
      role: "Admin",
      platformAdmin: false,
      account: { name: "Taylor Morgan", email: "taylor@example.invalid", provider: "Microsoft" },
      businesses: [{ businessId: workspaceId, name: workspaceName, role: "Admin" }],
    };
  }
  if (pathname === "/api/staff/referrals") {
    return {
      referrals,
      limited: false,
      totals: { byStatus: referrals.reduce<Record<string, number>>((counts, r) => ({ ...counts, [r.status]: (counts[r.status] ?? 0) + 1 }), {}), needsAttention: referrals.filter(r => r.status === "New").length },
    };
  }
  if (pathname.startsWith("/api/staff/referrals/") && pathname.endsWith("/history")) {
    const id = decodeURIComponent(pathname.split("/")[4] ?? "");
    return { history: previewHistory[id] ?? [] };
  }
  if (pathname.startsWith("/api/staff/referrals/") && pathname.endsWith("/activity")) {
    const id = decodeURIComponent(pathname.split("/")[4] ?? "");
    return { activity: [...(previewActivity[id] ?? [])].sort((a, b) => String(a.occurredAt).localeCompare(String(b.occurredAt))) };
  }
  if (pathname === "/api/staff/partners") return { partners: partnerRows };
  if (pathname === "/api/staff/cards") return { cards: cardRows };
  if (pathname === "/api/staff/members") {
    return { members: [
      { id: "preview-member-1", name: "Taylor Morgan", email: "taylor@example.invalid", role: "Admin", etag: "preview-v1" },
      { id: "preview-member-2", name: "Sam Lee", email: "sam@example.invalid", role: "Staff", etag: "preview-v1" },
    ] };
  }
  if (pathname === "/api/staff/business/profile") {
    return {
      name: workspaceName,
      officeName: "Redwood Main Office",
      welcomeText: "Welcome. Tell us who referred you and our team will be in touch.",
      phone: "(555) 010-0199",
      logoUrl: "",
      acceptReferrals: true,
      accepting: true,
      suspended: false,
      alertEmail: "office@example.invalid",
      billingStatus: "active",
      monthlyPriceUsd: 50,
      etag: "preview-profile-v1",
    };
  }
  if (pathname === "/api/staff/billing") {
    return { plan: "workspace", amountUsd: 50, interval: "month", status: "active", billingExempt: false, cancelAtPeriodEnd: false, configured: false, testMode: true, customerLinked: false };
  }
  if (pathname === "/api/staff/alerts") {
    return { enabled: true, recipient: "office@example.invalid", waiting: 1, retrying: 0, smtpConfigured: false, failed: 0, stalled: 0 };
  }
  if (pathname === "/api/staff/invitations") return { invitations: [] };
  if (pathname === "/api/staff/offices") return { offices: officeRows };
  if (pathname === "/api/staff/analytics") return staffReport;
  if (/^\/api\/staff\/cards\/[^/]+\/preview$/.test(pathname)) {
    return { officeName: "Redwood Main Office", businessName: workspaceName, welcomeText: "Welcome to Redwood Family Dental.", accepting: true };
  }
  return undefined;
}

function adminPreview(pathname: string): unknown {
  if (pathname === "/api/admin/session") {
    return {
      ok: true,
      email: "platform-admin@example.invalid",
      account: { name: "Local Platform Admin", email: "platform-admin@example.invalid", provider: "Microsoft" },
      acceptingGlobally: true,
      smtpConfigured: false,
      stripeConfigured: false,
      monthlyPriceUsd: 50,
      publicOrigin: "http://localhost:3000",
      canonicalOriginReady: true,
    };
  }
  if (pathname === "/api/admin/businesses") {
    return {
      businesses: [
        business,
        { ...business, businessId: "preview-maple-ortho", name: "Maple Orthodontics", officeName: "Maple Main Office", billingStatus: "trialing", monthlyRecurringUsd: 50, cards: 1, taps: 12, referrals: 4 },
      ],
      totals: { businesses: 2, cards: 3, taps: 33, referrals: 12 },
    };
  }
  if (pathname === "/api/admin/financial") return { connected: true, mode: "test", quantityReview: [], subscriptions: [
    { businessId: workspaceId, plan: "workspace", status: "active", monthlyAmountUsd: 150, quantity: 3, cancelAtPeriodEnd: false, currentPeriodEnd: Math.floor(Date.now() / 1000) + 12 * 86400 },
    { businessId: "preview-maple-ortho", plan: "workspace", status: "trialing", monthlyAmountUsd: 50, quantity: 1, cancelAtPeriodEnd: false, currentPeriodEnd: Math.floor(Date.now() / 1000) + 9 * 86400 },
  ] };
  if (pathname === "/api/admin/crm") return { contacts: crmContacts.map(c => ({ ...c, suggestedBusinessId: !c.businessId && c.email.endsWith("@mapleortho.example") ? "preview-maple-ortho" : null })) };
  const crmActivityMatch = pathname.match(/^\/api\/admin\/crm\/contacts\/([^/]+)\/activity$/);
  if (crmActivityMatch) return { activity: (crmActivity.get(decodeURIComponent(crmActivityMatch[1])) ?? []).slice().sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)) };
  if (pathname === "/api/admin/demo-requests") {
    return { requests: [
      { id: "preview-request-1", contacted: false, name: "Morgan Ellis", email: "morgan@example.invalid", businessName: "Summit Home Services", phone: "(555) 010-0140", notes: "Interested in referral tracking.", createdAt: "2026-11-25T18:00:00Z" },
    ] };
  }
  if (pathname === "/api/admin/notification-health") {
    return { workspaces: [{ businessId: workspaceId, failedNotifications: 0 }] };
  }
  if (pathname === "/api/admin/offices") {
    return { offices: [{ ...officeRows[0], businessId: workspaceId }] };
  }
  if (pathname === "/api/admin/onboarding") return { customers: [], config: { enabled: false } };
  if (pathname === "/api/admin/email") return { required: true, connected: false, email: "" };
  if (pathname === "/api/admin/signup") return { enabled: false };
  const activityMatch = pathname.match(/^\/api\/admin\/businesses\/([^/]+)\/activity$/);
  if (activityMatch) {
    return { activity: [
      { id: "preview-activity-1", createdAt: "2026-11-24T17:30:00Z", actor: "Taylor Morgan", action: "Referral received" },
    ] };
  }
  const businessMatch = pathname.match(/^\/api\/admin\/businesses\/([^/]+)$/);
  if (businessMatch) {
    const selected = businessMatch[1] === "preview-maple-ortho"
      ? { ...business, businessId: "preview-maple-ortho", name: "Maple Orthodontics", officeName: "Maple Main Office", billingStatus: "trialing", monthlyRecurringUsd: 50, cards: 1, taps: 12, referrals: 4 }
      : business;
    return {
      lastTestReferral: null,
      business: selected,
      cards: cardRows.map(card => ({ ...card, createdAt: "2026-10-01T12:00:00Z", taps: 11, referrals: 4 })),
      partners: partnerRows,
      offices: officeRows,
      members: [
        { id: "preview-member-1", email: "taylor@example.invalid", role: "Admin", etag: "preview-v1" },
        { id: "preview-member-2", email: "sam@example.invalid", role: "Staff", etag: "preview-v1" },
      ],
      invitations: [],
    };
  }
  if (pathname === "/api/admin/businesses/preview-redwood-dental/cards") {
    return { partnerName: "Canyon Family Dental", cards: cardRows };
  }
  if (pathname.endsWith("/support-access")) return { expiresAt: "2026-12-06T18:00:00Z" };
  if (pathname.endsWith("/support-access/referrals")) return { referrals };
  if (pathname.endsWith("/support-access/activity")) return { activity: [] };
  return undefined;
}

export function getLocalPreviewResponse(role: LocalPreviewRole, pathname: string): unknown {
  return role === "staff" ? staffPreview(pathname) : adminPreview(pathname);
}

/* Outreach CRM sample data for the admin local preview. Writes stay in memory and mirror the API's duplicate rules. */
type PreviewCrmContact = { id: string; kind: "person" | "organization"; name: string; organization: string; role: string; email: string; phone: string; website: string; owner: string; tags: string[]; stage: string; lostReason?: string | null; businessId?: string | null; source: string; notes: string; lastOutreachAt?: string | null; lastOutreachKind?: string | null; lastOutreachOutcome?: string | null; lastOutreachBy?: string | null; createdAt: string; updatedAt: string; etag: string };
type PreviewCrmActivity = { id: string; kind: string; outcome?: string | null; body?: string; occurredAt: string; actor: string };
const crmAgo = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
function crmSeed(id: number, kind: PreviewCrmContact["kind"], name: string, extra: Partial<PreviewCrmContact>): PreviewCrmContact {
  return { id: `crm-contact-preview-${id}`, kind, name, organization: "", role: "", email: "", phone: "", website: "", owner: "", tags: [], stage: "lead", source: "manual", notes: "", createdAt: crmAgo(30 - id), updatedAt: crmAgo(10 - id / 2), etag: "preview-crm-v1", ...extra };
}
const crmContacts: PreviewCrmContact[] = [
  crmSeed(1, "organization", "Cedar Family Dental", { website: "cedarfamilydental.example", phone: "(555) 010-2001", owner: "Taylor Morgan", tags: ["dental"] }),
  crmSeed(2, "person", "Morgan Ellis", { organization: "Summit Home Services", email: "morgan@example.invalid", phone: "(555) 010-0140", source: "walkthrough", tags: ["walkthrough"], notes: "Interested in referral tracking." }),
  crmSeed(3, "person", "Dr. Priya Shah", { organization: "Lakeside Chiropractic", role: "Owner", email: "priya@lakesidechiro.example", owner: "Sam Lee", stage: "contacted", lastOutreachAt: crmAgo(3), lastOutreachKind: "email", lastOutreachOutcome: "no_answer", lastOutreachBy: "Sam Lee", tags: ["chiro"] }),
  crmSeed(4, "organization", "Northside Physical Therapy", { website: "northsidept.example", phone: "(555) 010-2004", owner: "Taylor Morgan", stage: "contacted", lastOutreachAt: crmAgo(22), lastOutreachKind: "call", lastOutreachOutcome: "voicemail", lastOutreachBy: "Taylor Morgan" }),
  crmSeed(5, "person", "Jordan Reyes", { organization: "Maple Orthodontics", role: "Office manager", email: "jordan@mapleortho.example", owner: "Sam Lee", stage: "conversation", lastOutreachAt: crmAgo(1), lastOutreachKind: "meeting", lastOutreachOutcome: "reached", lastOutreachBy: "Sam Lee" }),
  crmSeed(6, "organization", "Redwood Dental", { website: "redwooddental.example", owner: "Taylor Morgan", stage: "customer", businessId: workspaceId, lastOutreachAt: crmAgo(40), lastOutreachKind: "call", lastOutreachOutcome: "reached", lastOutreachBy: "Taylor Morgan" }),
  crmSeed(7, "person", "Alex Kim", { organization: "Brightside Vision", role: "Practice owner", email: "alex@brightside.example", stage: "lost", lostReason: "Already uses another referral tool.", lastOutreachAt: crmAgo(18), lastOutreachKind: "email", lastOutreachOutcome: "replied", lastOutreachBy: "Sam Lee" }),
];
const crmActivity = new Map<string, PreviewCrmActivity[]>([
  ["crm-contact-preview-3", [{ id: "a1", kind: "email", outcome: "no_answer", body: "Sent intro email with the walkthrough link.", occurredAt: crmAgo(3), actor: "Sam Lee" }]],
  ["crm-contact-preview-5", [
    { id: "a2", kind: "call", outcome: "reached", body: "Interested; booked a demo.", occurredAt: crmAgo(6), actor: "Sam Lee" },
    { id: "a3", kind: "meeting", outcome: "reached", body: "Demo went well. Sending trial link.", occurredAt: crmAgo(1), actor: "Sam Lee" },
  ]],
  ["crm-contact-preview-6", [{ id: "a4", kind: "system", body: "Subscription is active: moved from conversation to customer.", occurredAt: crmAgo(35), actor: "Stripe" }]],
]);
const crmClean = (s?: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const crmPhone = (s?: unknown) => { let d = String(s ?? "").replace(/\D/g, ""); if (d.length === 11 && d[0] === "1") d = d.slice(1); return d.length >= 7 ? d : ""; };
function crmDuplicate(draft: Partial<PreviewCrmContact>, exceptId?: string) {
  const email = String(draft.email ?? "").trim().toLowerCase(), phone = crmPhone(draft.phone);
  const site = draft.kind === "organization" ? String(draft.website ?? "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "") : "";
  return crmContacts.find(c => c.id !== exceptId && ((email && c.email === email) || (phone && crmPhone(c.phone) === phone)
    || (site && c.kind === "organization" && c.website.toLowerCase().replace(/^www\./, "") === site)
    || (crmClean(draft.name) && c.kind === draft.kind && crmClean(c.name) === crmClean(draft.name) && (c.kind === "organization" || crmClean(c.organization) === crmClean(draft.organization)))));
}
const crmDup = (c: PreviewCrmContact): WriteResult => ({ status: 409, body: { error: `Already in Outreach: ${c.name}.`, duplicateId: c.id } });
function crmFields(body: Record<string, unknown>) {
  const pick = (k: string) => typeof body[k] === "string" ? (body[k] as string).trim() : undefined;
  return { name: pick("name"), organization: pick("organization"), role: pick("role"), email: pick("email")?.toLowerCase(), phone: pick("phone"), website: pick("website"), owner: pick("owner"), notes: pick("notes"),
    tags: Array.isArray(body.tags) ? (body.tags as unknown[]).map(String).map(t => t.trim()).filter(Boolean) : undefined };
}
function handleCrmWrite(method: string, pathname: string, body: Record<string, unknown>): WriteResult | undefined {
  const now = new Date().toISOString(), etag = () => "preview-crm-" + Math.random().toString(36).slice(2, 10);
  if (method === "POST" && pathname === "/api/admin/crm/contacts") {
    const fields = Object.fromEntries(Object.entries(crmFields(body)).filter(([, v]) => v !== undefined)) as Partial<PreviewCrmContact>;
    const draft = { ...fields, kind: body.kind === "organization" ? "organization" as const : "person" as const };
    if (!draft.name) return { status: 400, body: { error: "Enter a name." } };
    const existing = crmDuplicate(draft); if (existing) return crmDup(existing);
    const contact: PreviewCrmContact = { ...crmSeed(0, draft.kind, draft.name, draft), id: "crm-contact-preview-" + Math.random().toString(36).slice(2, 10), createdAt: now, updatedAt: now, etag: etag() };
    crmContacts.unshift(contact);
    return { status: 200, body: contact };
  }
  if (method === "POST" && pathname === "/api/admin/crm/import") {
    let created = 0; const duplicates: string[] = [];
    for (const row of (Array.isArray(body.contacts) ? body.contacts : []) as Record<string, unknown>[]) {
      const result = handleCrmWrite("POST", "/api/admin/crm/contacts", { ...row, kind: row.kind });
      if (result?.status === 200) created++; else duplicates.push(String(row.name ?? ""));
    }
    return { status: 200, body: { created, duplicates, invalid: [] } };
  }
  const match = /^\/api\/admin\/crm\/contacts\/([^/]+)(\/activity)?$/.exec(pathname);
  if (!match) return undefined;
  const id = decodeURIComponent(match[1]), contact = crmContacts.find(c => c.id === id);
  if (method === "DELETE") { if (contact) crmContacts.splice(crmContacts.indexOf(contact), 1); return { status: 200, body: { ok: true } }; }
  if (!contact) return { status: 404, body: { error: "Contact not found." } };
  if (body.etag !== contact.etag) return { status: 409, body: { error: "This record changed. Refresh and try again." } };
  const log = (entry: Omit<PreviewCrmActivity, "id">) => crmActivity.set(id, [...(crmActivity.get(id) ?? []), { ...entry, id: Math.random().toString(36).slice(2) }]);
  if (method === "PATCH" && !match[2]) {
    const fields = Object.fromEntries(Object.entries(crmFields(body)).filter(([, v]) => v !== undefined)) as Partial<PreviewCrmContact>;
    const existing = crmDuplicate({ ...contact, ...fields }, id); if (existing) return crmDup(existing);
    Object.assign(contact, fields);
    if (typeof body.businessId === "string") contact.businessId = body.businessId || null;
    if (typeof body.stage === "string" && body.stage !== contact.stage) {
      if (body.stage === "lost" && !String(body.lostReason ?? "").trim()) return { status: 400, body: { error: "Enter why this contact is not interested." } };
      log({ kind: "stage", body: `Moved from ${contact.stage} to ${body.stage}${body.stage === "lost" ? ": " + body.lostReason : "."}`, occurredAt: now, actor: "Local Platform Admin" });
      contact.stage = body.stage; contact.lostReason = body.stage === "lost" ? String(body.lostReason) : null;
    }
    contact.updatedAt = now; contact.etag = etag();
    return { status: 200, body: contact };
  }
  if (method === "POST" && match[2]) {
    const kind = String(body.kind), outcome = kind === "note" ? null : String(body.outcome ?? "");
    log({ kind, outcome, body: String(body.body ?? ""), occurredAt: now, actor: "Local Platform Admin" });
    let stageChanged = false;
    if (kind !== "note") {
      Object.assign(contact, { lastOutreachAt: now, lastOutreachKind: kind, lastOutreachOutcome: outcome, lastOutreachBy: "Local Platform Admin" });
      const next = outcome === "replied" || (kind === "meeting" && outcome === "reached") ? "conversation" : "contacted";
      if (contact.stage === "lead" || (contact.stage === "contacted" && next === "conversation")) { contact.stage = next; stageChanged = true; }
      contact.updatedAt = now; contact.etag = etag();
    }
    return { status: 200, body: { ok: true, stageChanged, contact } };
  }
  return undefined;
}
