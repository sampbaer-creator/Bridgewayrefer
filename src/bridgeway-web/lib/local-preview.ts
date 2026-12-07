export type LocalPreviewRole = "staff" | "admin";

const workspaceId = "preview-redwood-dental";
const workspaceName = "Redwood Family Dental";

const referrals = [
  {
    id: "preview-referral-1",
    name: "Jordan Lee",
    firstName: "Jordan",
    lastName: "Lee",
    email: "jordan@example.invalid",
    phone: "(555) 010-0101",
    notes: "Interested in a new-patient consultation.",
    doctorCode: "preview-card-1",
    doctorName: "Main Office",
    partnerId: "preview-partner-1",
    partnerName: "Canyon Family Dental",
    officeId: "preview-office-1",
    cardId: "preview-card-1",
    ownerId: "preview-member-1",
    ownerName: "Taylor Morgan",
    serviceType: "New patient consultation",
    postalCode: "84043",
    status: "New",
    createdAt: "2026-11-24T17:30:00Z",
    updatedAt: "2026-11-24T17:30:00Z",
    nextAction: "Contact within one business day",
    etag: "preview-referral-v1",
  },
  {
    id: "preview-referral-2",
    name: "Casey Rivera",
    firstName: "Casey",
    lastName: "Rivera",
    email: "casey@example.invalid",
    phone: "(555) 010-0102",
    notes: "",
    doctorCode: "preview-card-2",
    doctorName: "Main Office",
    partnerId: "preview-partner-2",
    partnerName: "Maple Orthodontics",
    officeId: "preview-office-1",
    cardId: "preview-card-2",
    ownerId: "preview-member-2",
    ownerName: "Sam Lee",
    serviceType: "Orthodontic consultation",
    postalCode: "84042",
    status: "Scheduled",
    createdAt: "2026-11-20T16:15:00Z",
    updatedAt: "2026-11-22T18:00:00Z",
    nextAction: "Confirm the next step",
    etag: "preview-referral-v1",
  },
];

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
      totals: { byStatus: { New: 3, Contacted: 2, Scheduled: 2, Completed: 1 }, needsAttention: 3 },
    };
  }
  if (pathname.startsWith("/api/staff/referrals/") && pathname.endsWith("/history")) {
    return { history: [] };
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
  if (pathname === "/api/admin/financial") return { connected: false, mode: "test", subscriptions: [] };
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
