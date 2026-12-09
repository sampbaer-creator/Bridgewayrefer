import type { Report } from "./api";

/** Synthetic numbers for the public dashboard preview. No real business or referral data. */
const partners = [
  { officeId: "sample-1", name: "Canyon Family Dental", opens: [9, 11, 12, 14, 15, 18], total: [4, 5, 5, 6, 7, 8], outcomes: [2, 3, 3, 4, 4, 5] },
  { officeId: "sample-2", name: "Ridgeview Pediatrics", opens: [6, 7, 9, 9, 11, 13], total: [3, 3, 4, 4, 5, 6], outcomes: [1, 2, 2, 3, 3, 4] },
  { officeId: "sample-3", name: "Summit Physical Therapy", opens: [4, 5, 5, 7, 8, 9], total: [2, 2, 3, 3, 3, 4], outcomes: [1, 1, 2, 2, 2, 3] },
  { officeId: "sample-4", name: "Harbor Chiropractic", opens: [2, 3, 3, 4, 5, 6], total: [1, 1, 2, 2, 2, 3], outcomes: [0, 1, 1, 1, 1, 2] },
];
const months = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

const trend = months.map((month, i) => ({
  month,
  total: sum(partners.map(p => p.total[i])),
  opens: sum(partners.map(p => p.opens[i])),
  outcomes: sum(partners.map(p => p.outcomes[i])),
  offices: Object.fromEntries(partners.map(p => [p.officeId, p.total[i]])),
  officeOpens: Object.fromEntries(partners.map(p => [p.officeId, p.opens[i]])),
}));
const last = months.length - 1;
const officeTotals = (pick: (values: number[]) => number) => partners.map(p => ({ officeId: p.officeId, name: p.name, total: pick(p.total), opens: pick(p.opens), outcomes: pick(p.outcomes) }));

export const sampleReport: Report = {
  month: months[last],
  monthLabel: "December 2026",
  availableMonths: [...months].reverse(),
  total: trend[last].total,
  linkOpens: trend[last].opens,
  outcomes: trend[last].outcomes,
  outcomeLabel: "Completed requests this month",
  hasSubmissions: true,
  referringOffices: partners.length,
  previousTotal: trend[last - 1].total,
  invalidDates: 0,
  trend,
  offices: partners.map(p => ({ officeId: p.officeId, name: p.name, active: true, count: p.total[last], opens: p.opens[last], outcomes: p.outcomes[last] })),
  periods: {
    monthOffices: [{ officeId: "sample-office", name: "Main Office", total: trend[last].total, opens: trend[last].opens, outcomes: trend[last].outcomes }],
    allTimeOffices: officeTotals(sum),
    years: [{ label: "2026", offices: officeTotals(sum), months: trend.map(({ month, total, opens, outcomes }) => ({ month, total, opens, outcomes })) }],
  },
};

export const sampleQueue = [
  { name: "Jordan P.", partner: "Canyon Family Dental", service: "New patient exam", badge: "New" },
  { name: "Avery L.", partner: "Ridgeview Pediatrics", service: "Consultation", badge: "Call today" },
  { name: "Sam R.", partner: "Summit Physical Therapy", service: "Follow-up", badge: "Scheduled" },
];
