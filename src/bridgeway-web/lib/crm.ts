/** Platform outreach CRM: shared types, labels and the same duplicate keys the API enforces. */
export const crmStages = [
  { id: "lead", title: "Lead" },
  { id: "contacted", title: "Contacted" },
  { id: "conversation", title: "In conversation" },
  { id: "customer", title: "Customer" },
  { id: "lost", title: "Not interested" },
] as const;
export type CrmStage = typeof crmStages[number]["id"];
export type CrmKind = "person" | "organization";
export type CrmActivityKind = "call" | "text" | "email" | "meeting" | "note";
export type CrmOutcome = "reached" | "no_answer" | "voicemail" | "replied";

export type CrmContact = {
  id: string; kind: CrmKind; name: string; organization: string; role: string; email: string; phone: string; website: string;
  owner: string; tags: string[]; stage: CrmStage; lostReason?: string | null; businessId?: string | null; suggestedBusinessId?: string | null;
  source: "manual" | "walkthrough" | "import"; notes: string;
  lastOutreachAt?: string | null; lastOutreachKind?: CrmActivityKind | null; lastOutreachOutcome?: CrmOutcome | null; lastOutreachBy?: string | null;
  createdAt: string; updatedAt?: string; etag: string;
};
export type CrmActivity = { id: string; kind: CrmActivityKind | "stage" | "system"; outcome?: CrmOutcome | null; body?: string; occurredAt: string; actor?: string };
export type CrmSubscription = { businessId: string; plan: string; status: string; monthlyAmountUsd: number | null; cancelAtPeriodEnd: boolean; currentPeriodEnd?: number };

export const crmActivityLabels: Record<string, string> = { call: "Call", text: "Text", email: "Email", meeting: "Meeting", note: "Note", stage: "Stage change", system: "Billing" };
export const crmOutcomeLabels: Record<CrmOutcome, string> = { reached: "Reached", no_answer: "No answer", voicemail: "Left voicemail", replied: "Replied" };
export const crmSourceLabels: Record<string, string> = { manual: "Added by hand", walkthrough: "Walkthrough request", import: "Imported" };

/** Days after an outreach during which another outreach asks for confirmation. */
export const COOL_DOWN_DAYS = 14;

const freeMail = new Set(["gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "msn.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "mail.com", "comcast.net", "att.net", "verizon.net"]);
export function phoneKey(phone?: string) {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  return digits.length >= 7 ? digits : "";
}
export function domainKey(website?: string, email?: string) {
  let host = "";
  if (website?.trim()) { try { host = new URL(website.includes("://") ? website.trim() : "https://" + website.trim()).hostname.toLowerCase(); } catch { host = ""; } }
  else if (email?.includes("@")) host = email.trim().toLowerCase().split("@")[1];
  host = host.replace(/^www\./, "");
  return host.includes(".") && !freeMail.has(host) ? host : "";
}
const clean = (s?: string) => (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Keys a draft shares with an existing contact, mirroring CrmEndpoints.Keys on the server. */
export function crmMatches(draft: Partial<CrmContact>, contacts: CrmContact[], exceptId?: string) {
  const email = draft.email?.trim().toLowerCase(), phone = phoneKey(draft.phone);
  const domain = draft.kind === "organization" ? domainKey(draft.website) : "";
  const name = clean(draft.name), org = draft.kind === "person" ? clean(draft.organization) : "";
  return contacts.filter(c => c.id !== exceptId && (
    (email && c.email.toLowerCase() === email) ||
    (phone && phoneKey(c.phone) === phone) ||
    (domain && c.kind === "organization" && domainKey(c.website) === domain) ||
    (name && c.kind === draft.kind && clean(c.name) === name && (c.kind === "organization" || clean(c.organization) === org))));
}

export function relativeTime(value?: string | null) {
  if (!value) return "";
  const minutes = Math.round((Date.now() - Date.parse(value)) / 60000);
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days}d ago` : new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
export function contactedRecently(c: CrmContact) {
  return Boolean(c.lastOutreachAt && Date.now() - Date.parse(c.lastOutreachAt) < COOL_DOWN_DAYS * 86400000);
}

/** Parses a CSV with a header row. Recognised columns: name, kind/type, organization/company, role/title, email, phone, website, owner, tags, notes. */
export function parseCrmCsv(text: string) {
  const rows: string[][] = []; let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (ch === '"') quoted = false; else field += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows.filter(r => r.some(cell => cell.trim()));
  if (!header) return [];
  const names = header.map(h => clean(h));
  const col = (...keys: string[]) => names.findIndex(n => keys.includes(n));
  const at = { name: col("name", "full name", "contact"), kind: col("kind", "type"), organization: col("organization", "organisation", "company", "business"), role: col("role", "title", "job title"), email: col("email", "email address"), phone: col("phone", "phone number", "mobile"), website: col("website", "url", "domain"), owner: col("owner"), tags: col("tags", "tag"), notes: col("notes", "note") };
  const get = (r: string[], i: number) => (i >= 0 ? r[i] ?? "" : "").trim();
  return body.map(r => {
    const kindText = get(r, at.kind).toLowerCase();
    const kind: CrmKind = kindText.startsWith("org") || kindText.startsWith("comp") || kindText.startsWith("bus") ? "organization" : "person";
    return { kind, name: get(r, at.name) || get(r, at.organization), organization: get(r, at.organization), role: get(r, at.role), email: get(r, at.email), phone: get(r, at.phone), website: get(r, at.website), owner: get(r, at.owner), tags: get(r, at.tags).split(/[;|]/).map(t => t.trim()).filter(Boolean), notes: get(r, at.notes) };
  }).filter(r => r.name);
}
