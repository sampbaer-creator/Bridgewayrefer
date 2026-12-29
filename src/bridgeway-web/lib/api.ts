export class ApiError extends Error { constructor(message: string, public status: number, public retryAfterSeconds?: number, public duplicateId?: string) { super(message); } }
import { inDemo } from "./demo";
export const WORKSPACE_KEY = "bridgeway.workspace";
/** The demo keeps its own key so it never changes the workspace a signed-in customer last used. */
export const workspaceKey = () => inDemo() ? "bridgeway.demo-workspace" : WORKSPACE_KEY;
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (inDemo()) {
    // Loaded only on the /demo pages. Nothing in the demo reaches the server.
    const { demoResponse } = await import("./demo-api");
    const { status, body } = demoResponse(path, options);
    if (status >= 400) throw new ApiError((body as { error: string }).error, status);
    return body as T;
  }
  const workspace = typeof window === "undefined" ? "" : window.localStorage.getItem(WORKSPACE_KEY) || "";
  const response = await fetch(path, { ...options, cache: "no-store", credentials: "same-origin", headers: { "Content-Type": "application/json", ...(workspace ? { "X-Bridgewayrefer-Business": workspace } : {}), ...options.headers } });
  if (response.status === 401 || response.redirected) throw new ApiError("Your staff session has ended. Please sign in again.", 401);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(body.error || `Could not complete the request (HTTP ${response.status}).`, response.status, typeof body.retryAfterSeconds === "number" ? body.retryAfterSeconds : undefined, typeof body.duplicateId === "string" ? body.duplicateId : undefined);
  return body as T;
}
export type PatientFormDesign = {
  template?: "general" | "consultation";
  headline?: string | null;
  introduction?: string | null;
  formHeading?: string | null;
  submitLabel?: string | null;
  successHeading?: string | null;
  websiteUrl?: string | null;
};
export type PublicConfig = { officeName: string; partnerName?: string; welcomeText: string; accepting: boolean; businessName?: string; logoUrl?: string; officeLogoUrl?: string; phone?: string; patientForm?: PatientFormDesign | null };
/** Statuses staff can set. Quoted and Won are retired; older records that still have them map onto the board below. */
export const statuses = ["New", "Contacted", "Scheduled", "Completed", "Closed"] as const;
export type Referral = { id: string; name: string; firstName?: string; lastName?: string; email: string; phone: string; notes: string; doctorCode: string; doctorName: string; partnerId?: string; partnerName?: string; officeId?: string; cardId?: string; ownerId?: string; ownerName?: string; serviceType?: string; postalCode?: string; status: string; createdAt: string; updatedAt?: string; nextAction?: string; nextActionAt?: string | null; resolvedAt?: string | null; closeReason?: string | null; lastOutreachAt?: string | null; lastOutreachKind?: string | null; lastOutreachOutcome?: string | null; lastReachedAt?: string | null; etag: string };
/** Totals for every referral matching the current search (status chips ignore the status filter). Sent with the first page only. */
export type ReferralTotals = { byStatus: Record<string, number>; needsAttention: number };
export type Partner = { id: string; name: string; active: boolean; etag?: string };
export type Business = { businessId: string; name: string; role: "Admin" | "Staff"; signupPending?: boolean };
export type Alerts = { enabled: boolean; recipient: string; waiting: number; retrying: number; smtpConfigured?: boolean; failed?: number; stalled?: number; oldestWaitingAt?: string; failures?: { id: string; attempts: number }[] };
export type ReferralHistory = { kind?: "status" | "assignment"; status?: string | null; ownerName?: string | null; unassigned?: boolean; reason?: string | null; actor: string; changedAt: string };
export type ContactKind = "call" | "text" | "email";
export type ContactOutcome = "reached" | "no_answer" | "voicemail";
export type ReferralActivity = { id: string; kind: ContactKind | "note"; outcome?: ContactOutcome | null; body?: string | null; actor: string; occurredAt: string; createdAt: string };
export const contactOutcomeLabels: Record<ContactOutcome, string> = { reached: "Reached", no_answer: "No answer", voicemail: "Voicemail" };
export const contactKindLabels: Record<ContactKind | "note", string> = { call: "Call", text: "Text", email: "Email", note: "Note" };
/** Board columns group statuses the way Jira status categories do: To Do, In Progress, Done. */
export const boardColumns = [
  { id: "todo", title: "To Do", statuses: ["New"] },
  { id: "progress", title: "In Progress", statuses: ["Contacted", "Scheduled"] },
  { id: "completed", title: "Completed", statuses: ["Completed", "Closed"] },
] as const;
export type BoardColumnId = typeof boardColumns[number]["id"];
export function boardColumnOf(status: string): BoardColumnId {
  if (status === "Won") return "completed";
  return boardColumns.find(column => (column.statuses as readonly string[]).includes(status))?.id ?? "progress";
}
export type PeriodPoint = { month: string; total: number; opens: number; outcomes: number };
export type OfficeCounts = { officeId: string; name: string; total: number; opens: number; outcomes: number };
export type Report = { month: string; monthLabel: string; availableMonths: string[]; total: number; linkOpens: number; referringOffices: number; previousTotal: number; invalidDates: number;
  hasSubmissions: boolean; outcomes: number; outcomeLabel: string;
  offices: { officeId: string; name: string; active: boolean; count: number; opens: number; outcomes: number }[];
  periods?: { monthOffices: OfficeCounts[]; allTimeOffices: OfficeCounts[]; years: { label: string; offices: OfficeCounts[]; months: PeriodPoint[] }[] };
  trend: { month: string; total: number; opens: number; outcomes: number; offices: Record<string, number>; officeOpens: Record<string, number> }[];
};


