import type { Report } from "./api";

/**
 * Deterministic synthetic data for the public dashboard demo. No real business, partner or
 * referral appears here, and nothing in the demo reads or writes the API.
 *
 * The selected month's totals are derived from its individual referrals, so the KPI cards,
 * the chart, the partner tables and the referral inbox always agree, including after the
 * product tour adds a demo referral.
 */

export type SamplePartner = { id: string; name: string };
export type SampleOffice = { id: string; name: string };
export type SampleReferral = {
  id: string;
  name: string;
  partnerId: string;
  officeId: string;
  service: string;
  status: string;
  ownerId: string;
  createdAt: string;
  nextAction: string;
  nextActionAt: string | null;
  opened?: boolean;
  demo?: boolean;
};

export const samplePartners: SamplePartner[] = [
  { id: "p-canyon", name: "Canyon Family Dental" },
  { id: "p-ridgeview", name: "Ridgeview Pediatrics" },
  { id: "p-summit", name: "Summit Physical Therapy" },
  { id: "p-harbor", name: "Harbor Chiropractic" },
];

export const sampleOffices: SampleOffice[] = [
  { id: "o-main", name: "Main Office" },
  { id: "o-north", name: "Northside Office" },
];

export const sampleStaff = [
  { id: "s-dana", name: "Dana M." },
  { id: "s-luis", name: "Luis R." },
  { id: "s-priya", name: "Priya K." },
];

/** The statuses staff can choose, as in the real inbox. */
export const sampleStatuses = ["New", "Contacted", "Scheduled", "Completed", "Quoted"] as const;
const closed = ["Completed", "Won", "Closed"];

/** The month the demo opens on. Fixed so the demo never depends on today's date. */
export const SAMPLE_MONTH = "2026-12";
const SAMPLE_TODAY = Date.parse("2026-12-18T17:00:00Z");

/** Earlier months, per partner: [submissions, completed, link opens]. */
const history: Record<string, Record<string, [number, number, number]>> = {
  "2026-07": { "p-canyon": [4, 2, 9], "p-ridgeview": [3, 1, 6], "p-summit": [2, 1, 4], "p-harbor": [1, 0, 2] },
  "2026-08": { "p-canyon": [5, 3, 11], "p-ridgeview": [3, 2, 7], "p-summit": [2, 1, 5], "p-harbor": [1, 1, 3] },
  "2026-09": { "p-canyon": [5, 3, 12], "p-ridgeview": [4, 2, 9], "p-summit": [3, 2, 5], "p-harbor": [2, 1, 3] },
  "2026-10": { "p-canyon": [6, 4, 14], "p-ridgeview": [4, 3, 9], "p-summit": [3, 2, 7], "p-harbor": [2, 1, 4] },
  "2026-11": { "p-canyon": [6, 3, 14], "p-ridgeview": [4, 2, 10], "p-summit": [3, 2, 8], "p-harbor": [2, 1, 5] },
};

/** Link opens this month that did not (yet) become a referral, per partner. */
const browsingOpens: Record<string, number> = { "p-canyon": 9, "p-ridgeview": 6, "p-summit": 5, "p-harbor": 3 };

const r = (id: string, name: string, partnerId: string, officeId: string, service: string, status: string, ownerId: string, day: number, nextAction = "", nextActionDay: number | null = null): SampleReferral => ({
  id, name, partnerId, officeId, service, status, ownerId,
  createdAt: `2026-12-${String(day).padStart(2, "0")}T16:${String(10 + day).padStart(2, "0")}:00Z`,
  nextAction,
  nextActionAt: nextActionDay === null ? null : `2026-12-${String(nextActionDay).padStart(2, "0")}T17:00:00Z`,
});

/** December's referrals. Names are fictional initials-style names. */
export const sampleReferrals: SampleReferral[] = [
  r("ref-01", "Jordan P.", "p-canyon", "o-main", "New patient exam", "New", "", 17),
  r("ref-02", "Avery L.", "p-ridgeview", "o-north", "Consultation", "Contacted", "", 16, "Call back", 17),
  r("ref-03", "Sam R.", "p-summit", "o-main", "Follow-up visit", "Contacted", "s-luis", 15, "Second call", 16),
  r("ref-04", "Morgan T.", "p-canyon", "o-main", "Cleaning", "Scheduled", "s-dana", 15, "Visit", 22),
  r("ref-05", "Riley C.", "p-harbor", "o-north", "Consultation", "Scheduled", "s-priya", 14, "Visit", 21),
  r("ref-06", "Casey B.", "p-ridgeview", "o-main", "New patient exam", "Contacted", "s-dana", 12, "Send forms", 19),
  r("ref-07", "Quinn A.", "p-canyon", "o-north", "Consultation", "Completed", "s-luis", 11),
  r("ref-08", "Taylor H.", "p-summit", "o-main", "Evaluation", "Completed", "s-priya", 10),
  r("ref-09", "Jamie W.", "p-canyon", "o-main", "Cleaning", "Completed", "s-dana", 9),
  r("ref-10", "Drew K.", "p-ridgeview", "o-north", "New patient exam", "Completed", "s-luis", 8),
  r("ref-11", "Reese N.", "p-canyon", "o-main", "Consultation", "Completed", "s-dana", 7),
  r("ref-12", "Skyler D.", "p-harbor", "o-main", "Evaluation", "Completed", "s-priya", 6),
  r("ref-13", "Parker J.", "p-ridgeview", "o-main", "Consultation", "Quoted", "s-luis", 5, "Follow up on estimate", 19),
  r("ref-14", "Emerson F.", "p-canyon", "o-north", "New patient exam", "Completed", "s-dana", 4),
  r("ref-15", "Rowan S.", "p-summit", "o-north", "Follow-up visit", "Completed", "s-priya", 3),
  r("ref-16", "Hayden V.", "p-canyon", "o-main", "Cleaning", "Completed", "s-luis", 2),
];

export const partnerName = (id: string) => samplePartners.find(p => p.id === id)?.name ?? "Direct request";
export const officeName = (id: string) => sampleOffices.find(o => o.id === id)?.name ?? "Main Office";
export const staffName = (id: string) => sampleStaff.find(s => s.id === id)?.name ?? "";

export function isClosed(status: string) { return closed.includes(status); }
export function isOverdue(referral: SampleReferral) {
  return !isClosed(referral.status) && !!referral.nextActionAt && Date.parse(referral.nextActionAt) < SAMPLE_TODAY;
}
/** The same rule as the real inbox: open referrals that are new, unassigned or overdue. */
export function needsAttention(referral: SampleReferral) {
  return !isClosed(referral.status) && (referral.status === "New" || !referral.ownerId || isOverdue(referral));
}

const months = [...Object.keys(history), SAMPLE_MONTH];
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** Builds the Overview report from the current referrals, the way the API reports a real workspace. */
export function buildSampleReport(referrals: SampleReferral[], month = SAMPLE_MONTH): Report {
  const current = Object.fromEntries(samplePartners.map(p => {
    const rows = referrals.filter(item => item.partnerId === p.id);
    const extraOpens = rows.filter(item => item.opened).length;
    return [p.id, [rows.length, rows.filter(item => isClosed(item.status)).length, browsingOpens[p.id] + rows.length + extraOpens] as [number, number, number]];
  }));
  const perMonth: Record<string, Record<string, [number, number, number]>> = { ...history, [SAMPLE_MONTH]: current };
  const sum = (m: string, i: 0 | 1 | 2) => samplePartners.reduce((total, p) => total + perMonth[m][p.id][i], 0);
  const trend = months.map(m => ({
    month: m, total: sum(m, 0), outcomes: sum(m, 1), opens: sum(m, 2),
    offices: Object.fromEntries(samplePartners.map(p => [p.id, perMonth[m][p.id][0]])),
    officeOpens: Object.fromEntries(samplePartners.map(p => [p.id, perMonth[m][p.id][2]])),
  }));
  const selected = trend.find(row => row.month === month) ?? trend[trend.length - 1];
  const index = trend.indexOf(selected);
  const allTime = samplePartners.map(p => ({ officeId: p.id, name: p.name,
    total: months.reduce((t, m) => t + perMonth[m][p.id][0], 0),
    outcomes: months.reduce((t, m) => t + perMonth[m][p.id][1], 0),
    opens: months.reduce((t, m) => t + perMonth[m][p.id][2], 0) }));
  // Receiving offices: December from the referral rows; earlier months split 60/40 between the offices.
  const officeRows = (m: string) => sampleOffices.map((office, i) => {
    if (m === SAMPLE_MONTH) {
      const rows = referrals.filter(item => item.officeId === office.id);
      return { officeId: office.id, name: office.name, total: rows.length, outcomes: rows.filter(item => isClosed(item.status)).length, opens: 0 };
    }
    const share = (value: number) => i === 0 ? Math.ceil(value * .6) : value - Math.ceil(value * .6);
    return { officeId: office.id, name: office.name, total: share(sum(m, 0)), outcomes: share(sum(m, 1)), opens: 0 };
  });
  const allOffices = sampleOffices.map((office, i) => ({ ...office, officeId: office.id,
    total: months.reduce((t, m) => t + officeRows(m)[i].total, 0),
    outcomes: months.reduce((t, m) => t + officeRows(m)[i].outcomes, 0), opens: 0 }));
  return {
    month: selected.month,
    monthLabel: monthLabel.format(new Date(selected.month + "-15T12:00:00Z")),
    availableMonths: [...months].reverse(),
    total: selected.total,
    linkOpens: selected.opens,
    outcomes: selected.outcomes,
    outcomeLabel: "Completed requests this month",
    hasSubmissions: true,
    referringOffices: samplePartners.length,
    previousTotal: trend[index - 1]?.total ?? 0,
    invalidDates: 0,
    trend,
    offices: samplePartners.map(p => ({ officeId: p.id, name: p.name, active: true, count: perMonth[selected.month][p.id][0], opens: perMonth[selected.month][p.id][2], outcomes: perMonth[selected.month][p.id][1] })),
    periods: {
      monthOffices: officeRows(selected.month).map(({ officeId, name, total, outcomes, opens }) => ({ officeId, name, total, outcomes, opens })),
      allTimeOffices: allOffices.map(({ officeId, name, total, outcomes, opens }) => ({ officeId, name, total, outcomes, opens })),
      years: [{ label: "2026", offices: allOffices.map(({ officeId, name, total, outcomes, opens }) => ({ officeId, name, total, outcomes, opens })), months: trend.map(({ month: m, total, opens, outcomes }) => ({ month: m, total, opens, outcomes })) }],
    },
  };
}

/** A new referral for the product tour, credited to the referring partner on the visitor's card. */
export function demoReferral(sequence: number, partnerId = "p-canyon"): SampleReferral {
  return { id: `demo-${sequence}`, name: "Alex G.", partnerId, officeId: "o-main", service: "New patient exam", status: "New", ownerId: "",
    createdAt: "2026-12-18T17:05:00Z", nextAction: "", nextActionAt: null, opened: true, demo: true };
}

/** Messages between the product pages and the framed dashboard. Same-origin only. */
export type DemoMessage =
  | { type: "bw-demo"; action: "add-referral"; sequence: number }
  | { type: "bw-demo"; action: "reset" }
  | { type: "bw-demo"; action: "view"; view: DemoView };
export type DemoView = "overview" | "inbox" | "network";
export type DemoEvent = { type: "bw-demo-event"; event: "ready" | "interaction" | "period" | "chart" | "view" | "referral-added" };

/** The visitor's card design, kept in this tab only (sessionStorage) so the tour and dashboard can show it. */
export const DEMO_CARD_KEY = "bridgeway.demo-card";
export type DemoCard = { name: string; material: string; logo: string | null };
export const DEFAULT_DEMO_CARD: DemoCard = { name: "Juniper Dental Studio", material: "wood", logo: null };
export function readDemoCard(): DemoCard {
  try {
    const stored = JSON.parse(sessionStorage.getItem(DEMO_CARD_KEY) ?? "null") as Partial<DemoCard> | null;
    if (!stored || typeof stored !== "object") return DEFAULT_DEMO_CARD;
    return {
      name: typeof stored.name === "string" && stored.name.trim() ? stored.name.slice(0, 40) : DEFAULT_DEMO_CARD.name,
      material: typeof stored.material === "string" ? stored.material : DEFAULT_DEMO_CARD.material,
      logo: typeof stored.logo === "string" && stored.logo.startsWith("data:image/") ? stored.logo : null,
    };
  } catch { return DEFAULT_DEMO_CARD; }
}
export function writeDemoCard(card: DemoCard) {
  try { sessionStorage.setItem(DEMO_CARD_KEY, JSON.stringify(card)); }
  catch {
    // A logo too large for storage still shows on this page; only the name and material carry over.
    try { sessionStorage.setItem(DEMO_CARD_KEY, JSON.stringify({ ...card, logo: null })); } catch { /* storage unavailable */ }
  }
  window.dispatchEvent(new Event("bw-demo-card"));
}
