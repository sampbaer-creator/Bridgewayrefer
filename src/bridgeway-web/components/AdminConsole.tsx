
"use client";
import BillingAnomalies from "./BillingAnomalies";
import PlatformOffices from "./PlatformOffices";
import SupportInspection from "./SupportInspection";
import { CountSync, DashboardIndicator, DashboardCount, DashboardSkeleton, useCountSync } from "./DashboardMotion";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Activity, ArrowLeft, ArrowRight, Building2, ChevronLeft, ChevronRight, Check, ClipboardList, Copy, CreditCard, DollarSign, ExternalLink, Inbox, MoreHorizontal, Plus, Radio, Search, UserPlus, X } from "lucide-react";
import AdminOnboarding from "./AdminOnboarding";
import { planCopy } from "../lib/plan-copy";
import GoogleSignIn from "./GoogleSignIn";
import AdminStripeSubscription from "./AdminStripeSubscription";
import PatientForm from "./PatientForm";
import AccountMenu from "./AccountMenu";
import { DashboardMetric } from "./DashboardMetric";
import { signOut, type Account } from "../lib/account";
import { api, ApiError, type PublicConfig, type PatientFormDesign } from "../lib/api";

type AdminSession = { email: string; account?: Account; acceptingGlobally: boolean; smtpConfigured: boolean; stripeConfigured: boolean; monthlyPriceUsd: number; publicOrigin?: string; canonicalOriginReady?: boolean };
type BusinessSummary = { businessId: string; name: string; createdAt: string; suspended: boolean; archived?: boolean; logoUrl?: string; officeName?: string; patientForm?: PatientFormDesign | null; patientCardCode?: string; welcomeText?: string; phone?: string; acceptReferrals: boolean; billingExempt: boolean; billingStatus: string; plan?: string; monthlyPriceUsd?: number; monthlyRecurringUsd?: number | null; hasStripeSubscription?: boolean; intakeOpen?: boolean; checkoutExpiresAt?: string; alertEmail: string; cards: number; taps: number; referrals: number; etag: string };
type Totals = { businesses: number; cards: number; taps: number; referrals: number };
type StripeFinance = { quantityReview?: { businessId: string; billedLocations: number | null; activeOffices: number }[]; connected: boolean; mode: "live" | "test"; subscriptions: { businessId: string; plan: string; status: string; monthlyAmountUsd: number | null; cancelAtPeriodEnd: boolean; currentPeriodEnd?: number }[] };
type AdminCard = { retired?: boolean; id: string; label: string; partnerId: string; partnerName: string; officeId?: string; officeName: string; active: boolean; createdAt: string; etag: string; url: string; taps: number; referrals: number };
type Detail = { lastTestReferral?: { id: string; createdAt: string; status: string; cardId: string; partnerId: string; officeId: string } | null; business: BusinessSummary; cards: AdminCard[]; partners: { id: string; name: string; active: boolean; etag?: string }[]; offices: { id: string; name: string; logoUrl?: string; active: boolean; etag?: string }[]; members: { id: string; etag: string; email: string; role: string }[]; invitations: { id: string; etag: string; email: string; role: string; expiresAt: string }[] };

const adminIcons = {
  offices: Building2, businesses: Building2, cards: CreditCard, create: Plus, website: Activity, financial: DollarSign, requests: Inbox, signup: ExternalLink, onboarding: UserPlus };
type WalkthroughRequest = { id: string; contacted: boolean; name: string; email: string; businessName: string; phone?: string; notes?: string; createdAt: string };

const paid = ["active", "trialing", "past_due"];
function liveState(b: BusinessSummary, session: AdminSession | null) {
  if (b.archived) return "Archived";
  if (b.suspended) return "Suspended";
  if (!session?.acceptingGlobally) return "Intake closed globally";
  if (!b.acceptReferrals) return "Intake off";
  if (!b.billingExempt && !paid.includes(b.billingStatus)) return "Awaiting payment";
  return "Live";
}

function WorkspaceDirectory({ title, rows, cards, relationship, busy, onToggle }: {
  title: string;
  busy: string;
  onToggle: (row: { id: string; active: boolean; etag?: string }) => void;
  rows: Detail["offices"] | Detail["partners"];
  cards: AdminCard[];
  relationship: "officeId" | "partnerId";
}) {
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const counts = new Map<string, number>();
  for (const card of cards) {
    const id = card[relationship];
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const visible = rows.filter(row => (!state || row.active === (state === "active")) &&
    `${row.name} ${row.id}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="card platform-relationship-directory" aria-labelledby="relationship-title">
    <h2 id="relationship-title">{title}</h2>
    <div className="platform-ops-toolbar">
      <input type="search" aria-label={`Search ${title.toLowerCase()}`} placeholder="Search name or ID" value={search} onChange={event => setSearch(event.target.value)} />
      <select aria-label="Filter directory status" value={state} onChange={event => setState(event.target.value)}>
        <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
      </select>
    </div>
    <div className="admin-table"><table className="office-table">
      <thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Issued cards</th><th scope="col">Intake action</th></tr></thead>
      <tbody>{visible.map(row => <tr key={row.id}>
        <td data-label="Name"><strong>{row.name}</strong><small className="admin-business-id">{row.id}</small></td>
        <td data-label="Status"><span className="admin-status-pill" data-live={row.active}>{row.active ? "Active" : "Inactive"}</span></td>
        <td data-label="Issued cards">{counts.get(row.id) ?? 0}</td>
        <td>{row.etag && <button className="secondary" type="button" disabled={Boolean(busy)} onClick={() => onToggle(row)}>{row.active ? "Pause intake" : "Enable intake"}</button>}</td>
      </tr>)}</tbody>
    </table></div>
    {!visible.length && <p className="empty" role="status">{rows.length ? "No entries match these filters." : "No entries in this workspace."}</p>}
  </section>;
}

function Revenue({ value }: { value: number | null }) {
  return value === null ? <span>Unavailable</span> : <DashboardCount currency value={value} />;
}

function sumRevenue(values: (number | undefined | null)[]) {
  return values.some(value => typeof value !== "number" || !Number.isFinite(value))
    ? null : values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

export default function AdminConsole({ signInFailed = false }: { signInFailed?: boolean }) {
  const [tab, setTab] = useState<"businesses" | "offices" | "cards" | "create" | "website" | "financial" | "requests" | "signup" | "onboarding">("businesses");
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [directoryPage, setDirectoryPage] = useState(0);
  const [directorySort, setDirectorySort] = useState("name");
  const [billingFilter, setBillingFilter] = useState("");
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const [requestQuery, setRequestQuery] = useState("");
  const [requestStatus, setRequestStatus] = useState("");
  const [requests, setRequests] = useState<WalkthroughRequest[] | null>(null);
  const [workspaceView, setWorkspaceView] = useState<"cards" | "offices" | "partners" | "inspection" | "patient" | "settings" | "people" | "activity">("cards");
  const [state, setState] = useState<"loading" | "ready" | "signin" | "denied">("loading");
  const [session, setSession] = useState<AdminSession | null>(null), [businesses, setBusinesses] = useState<BusinessSummary[]>([]), [totals, setTotals] = useState<Totals | null>(null), [stripeFinance, setStripeFinance] = useState<StripeFinance | null>(null);
  const [selected, setSelected] = useState(""), [detail, setDetail] = useState<Detail | null>(null);
  const [search, setSearch] = useState(""), [liveFilter, setLiveFilter] = useState("");
  const [copiedText, setCopiedText] = useState("");
  useEffect(() => {
    if (!copiedText) return;
    const timeout = window.setTimeout(() => setCopiedText(""), 1600);
    return () => window.clearTimeout(timeout);
  }, [copiedText]);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(""), [issued, setIssued] = useState<{ label: string; url: string }[]>([]);

  const [notificationHealth, setNotificationHealth] = useState<{ businessId: string; failedNotifications: number }[] | null>(null);
  const [notificationError, setNotificationError] = useState(false);
  const [activity, setActivity] = useState<{ id: string; createdAt: string; actor: string; action: string }[]>([]);
  const [activityBusiness, setActivityBusiness] = useState("");
  const [logoCheck, setLogoCheck] = useState<{ url: string; loaded: boolean } | null>(null);
  const [deleting, setDeleting] = useState<BusinessSummary | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<{ workspace: string; config: PublicConfig } | null>(null);
  const [moreSectionsOpen, setMoreSectionsOpen] = useState(false);
  const detailRequest = useRef(0);
  const fail = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) setState("signin");
    else if (e instanceof ApiError && e.status === 403) setState("denied");
    else setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
  }, []);

  const loadList = useCallback(async () => {
    try {
      const [s, list] = await Promise.all([api<AdminSession>("/api/admin/session"), api<{ businesses: BusinessSummary[]; totals: Totals }>("/api/admin/businesses")]);
      setSession(s); setBusinesses(list.businesses.sort((a, b) => a.name.localeCompare(b.name))); setTotals(list.totals); setState("ready");
      try { setStripeFinance(await api<StripeFinance>("/api/admin/financial")); } catch { setStripeFinance(null); }
    } catch (e) { fail(e); }
  }, [fail]);
  const loadDetail = useCallback(async (businessId: string, signal?: AbortSignal) => {
    const request = ++detailRequest.current;
    if (!businessId) { setDetail(null); return; }
    try {
      const result = await api<Detail>("/api/admin/businesses/" + encodeURIComponent(businessId), { signal });
      if (request === detailRequest.current && !signal?.aborted) setDetail(result);
    } catch (e) {
      if (request === detailRequest.current && !signal?.aborted) fail(e);
    }
  }, [fail]);

  useEffect(() => { if (new URLSearchParams(window.location.search).has("mailbox")) setTab("onboarding"); }, []);
  useEffect(() => { void loadList(); }, [loadList]);
  useEffect(() => {
    if (tab !== "requests") return;
    let live = true;
    api<{ requests: WalkthroughRequest[] }>("/api/admin/demo-requests").then(r => { if (live) setRequests(r.requests); }).catch(e => { if (live) fail(e); });
    return () => { live = false; };
  }, [tab, fail]);
  useEffect(() => {
    if (tab !== "website") return;
    const controller = new AbortController();
    api<{ workspaces: { businessId: string; failedNotifications: number }[] }>("/api/admin/notification-health", { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) { setNotificationHealth(data.workspaces ?? null); setNotificationError(!data.workspaces); } })
      .catch(() => { if (!controller.signal.aborted) setNotificationError(true); });
    return () => controller.abort();
  }, [tab]);
  useEffect(() => {
    const controller = new AbortController();
    setIssued([]);
    setPreview(null);
    setCopiedText("");
    void loadDetail(selected, controller.signal);
    return () => controller.abort();
  }, [selected, loadDetail]);

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key); setError(""); setNotice("");
    try { await action(); } catch (e) { fail(e); } finally { setBusy(""); }
  }
  const refreshAll = async () => { await loadList(); await loadDetail(selected); };

  function navigateAdminTab(next: typeof tab) {
    setTab(next);
    setMoreSectionsOpen(false);
    requestAnimationFrame(() => {
      pageHeading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  }

  function createBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    void run("business", async () => {
      const created = await api<{ businessId: string; name: string; inviteUrl: string }>("/api/admin/businesses", { method: "POST", body: JSON.stringify({ name: data.get("name"), adminEmail: data.get("adminEmail"), alertEmail: data.get("alertEmail") || null, billingExempt: data.get("billingExempt") === "on" }) });
      form.reset(); setNotice(`${created.name} created. Send the business admin this sign-in link: ${created.inviteUrl}`); await loadList(); setSelected(created.businessId); setWorkspaceView("cards"); setTab("cards");
    });
  }
  function updateBusiness(changes: { suspended?: boolean; billingExempt?: boolean; alertEmail?: string; logoUrl?: string; archived?: boolean; acceptReferrals?: boolean; welcomeText?: string; phone?: string; patientCardCode?: string; patientForm?: PatientFormDesign }) {
    if (!detail) return;
    void run("update", async () => { await api("/api/admin/businesses/" + detail.business.businessId, { method: "PATCH", body: JSON.stringify({ ...changes, etag: detail.business.etag }) }); if (changes.archived !== undefined) {
        setNotice(changes.archived ? "Business archived. Use the Archived filter to find it." : "Business restored.");
        setSelected("");
        setLiveFilter("");
        setTab("businesses");
        await loadList();
      } else {
        setNotice(changes.logoUrl !== undefined ? "Business logo saved." : "Business updated.");
        await refreshAll();
      } });
  }
  function uploadLogo(business: BusinessSummary, file?: File) {
    if (!file || busy) return;
    if (file.size === 0 || file.size > 2 * 1024 * 1024) {
      setError("Choose a logo up to 2 MB.");
      return;
    }

    void run("logo", async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      await api("/api/admin/businesses/" + business.businessId + "/logo", {
        method: "POST", body: JSON.stringify({ image: btoa(binary), etag: business.etag }),
      });
      await refreshAll();
      setNotice("Business logo uploaded.");
    });
  }

  function patientDraft(form: HTMLFormElement) {
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const patientForm: PatientFormDesign = {
      template: text("template") === "consultation" ? "consultation" : "general",
      headline: text("headline"), introduction: text("introduction"), formHeading: text("formHeading"),
      submitLabel: text("submitLabel"), successHeading: text("successHeading"), websiteUrl: text("websiteUrl"),
    };
    return { welcomeText: text("welcomeText"), phone: text("phone"), patientCardCode: data.get("patientCardCode")?.toString(), patientForm };
  }

  function savePatientForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateBusiness(patientDraft(event.currentTarget));
  }

  function previewPatientDraft(form: HTMLFormElement | null) {
    if (!form || !detail || !form.reportValidity()) return;
    const draft = patientDraft(form);
    const { business, cards, offices } = detail;
    const card = cards.find(item => item.active && item.id === draft.patientCardCode);
    const office = card && offices.find(item => item.id === card.officeId);
    setPreview({ workspace: business.businessId, config: {
      officeName: card?.officeName || business.officeName || business.name,
      businessName: business.name,
      partnerName: card?.partnerName,
      logoUrl: business.logoUrl,
      officeLogoUrl: office?.logoUrl,
      welcomeText: draft.welcomeText,
      phone: draft.phone,
      patientForm: draft.patientForm,
      accepting: Boolean(business.intakeOpen),
    } });
  }

  function requestDeletion(business: BusinessSummary) {
    setDeleteName("");
    setDeleteError("");
    setDeleting(business);
  }

  async function deleteBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deleting || deleteName.trim() !== deleting.name.trim() || busy) return;
    setBusy("delete");
    setDeleteError("");
    try {
      await api("/api/admin/businesses/" + deleting.businessId, {
        method: "DELETE", body: JSON.stringify({ etag: deleting.etag, name: deleteName.trim() }),
      });
      setDeleting(null);
      setSelected("");
      setTab("businesses");
      await loadList();
      setNotice("Workspace deleted from admin.");
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete this workspace.");
      if (error instanceof ApiError && error.status === 412) {
        setDeleteError("The workspace changed. Close this dialog and confirm again after it refreshes.");
        await loadDetail(deleting.businessId);
      }
    } finally {
      setBusy("");
    }
  }

  function previewCard(business: BusinessSummary, card: AdminCard) {
    void run("preview", async () => {
      const config = await api<PublicConfig>(`/api/admin/businesses/${business.businessId}/cards/${card.id}/preview`);
      setPreview({ workspace: business.businessId, config });
    });
  }

  function saveLogo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateBusiness({ logoUrl: String(new FormData(event.currentTarget).get("logoUrl") ?? "").trim() });
  }
  function saveAlert(event: FormEvent<HTMLFormElement>) { event.preventDefault(); updateBusiness({ alertEmail: String(new FormData(event.currentTarget).get("alertEmail") || "") }); }
  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!detail) return; const form = event.currentTarget; const data = new FormData(form);
    void run("invite", async () => { const result = await api<{ inviteUrl: string; email: string }>("/api/admin/businesses/" + detail.business.businessId + "/invitations", { method: "POST", body: JSON.stringify({ email: data.get("email"), role: data.get("role") }) }); form.reset(); setNotice(`Invite ready for ${result.email}. They sign in at ${result.inviteUrl}`); await loadDetail(selected); });
  }
  function updateMember(business: BusinessSummary, member: Detail["members"][number], action: { role?: string; revoke?: boolean }) {
    if (action.revoke && !window.confirm("Remove access for " + member.email + "?")) return;
    void run("team", async () => {
      await api(`/api/admin/businesses/${business.businessId}/members/${member.id}`, {
        method: "PATCH", body: JSON.stringify({ etag: member.etag, ...action }),
      });
      await loadDetail(business.businessId);
      setNotice(action.revoke ? "Access removed." : "Role updated.");
    });
  }

  function updateInvitation(business: BusinessSummary, invite: Detail["invitations"][number], replace: boolean) {
    if (!window.confirm(replace ? "Replace this invitation and invalidate its previous link?" : "Revoke this invitation?")) return;
    void run("team", async () => {
      const result = await api<{ inviteUrl?: string; sent?: boolean }>(`/api/admin/businesses/${business.businessId}/invitations/${invite.id}`, {
        method: "PATCH", body: JSON.stringify({ etag: invite.etag, replace }),
      });
      await loadDetail(business.businessId);
      setNotice(result.sent ? "Invitation resent." : result.inviteUrl ? "Email unavailable. Send the replacement invitation link: " + result.inviteUrl : "Invitation revoked.");
    });
  }

  function showActivity(businessId: string) {
    setWorkspaceView("activity");
    setActivityBusiness("");
    void run("activity", async () => {
      const result = await api<{ activity: typeof activity }>(`/api/admin/businesses/${businessId}/activity`);
      setActivity(result.activity);
      setActivityBusiness(businessId);
    });
  }

  function issueCards(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!detail) return; const form = event.currentTarget; const data = new FormData(form);
    const partner = String(data.get("partnerId") || "");
    void run("cards", async () => {
      const result = await api<{ partnerName: string; cards: { id: string; label: string; url: string }[] }>("/api/admin/businesses/" + detail.business.businessId + "/cards", { method: "POST", body: JSON.stringify({ partnerId: partner && partner !== "__new" ? partner : null, partnerName: partner === "__new" ? data.get("partnerName") : null, officeId: data.get("officeId") || null, quantity: Number(data.get("quantity") || 1), label: data.get("label") || null }) });
      form.reset(); setIssued(result.cards); setNotice(`${result.cards.length} card link${result.cards.length === 1 ? "" : "s"} issued for ${result.partnerName}. Write each URL to an NFC tag.`); await refreshAll();
    });
  }
  function addReceivingOffice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    void run("office", async () => {
      await api(`/api/admin/businesses/${encodeURIComponent(selected)}/directory/offices`, {
        method: "POST", body: JSON.stringify({ name: formData.get("name") }),
      });
      form.reset();
      await loadDetail(selected);
      setNotice("Receiving office added.");
    });
  }

  function updateDirectoryAccess(collection: "offices" | "partners", row: { id: string; active: boolean; etag?: string }) {
    if (!selected || !row.etag) return;
    if (row.active && !window.confirm("Pause intake for cards assigned to this entry? Existing records and links are retained.")) return;
    void run("directory:" + row.id, async () => {
      await api(`/api/admin/businesses/${encodeURIComponent(selected)}/directory/${collection}/${encodeURIComponent(row.id)}`, {
        method: "PATCH", body: JSON.stringify({ active: !row.active, etag: row.etag }),
      });
      await loadDetail(selected);
    });
  }

  function toggleCard(card: AdminCard) {
    void run(card.id, async () => { await api("/api/admin/cards/" + card.id, { method: "PATCH", body: JSON.stringify({ active: !card.active, etag: card.etag }) }); await loadDetail(selected); });
  }
  function retireCard(card: AdminCard) {
    if (!window.confirm("Permanently retire this card? Its link and identifier stay reserved.")) return;
    void run(card.id, async () => {
      await api("/api/admin/cards/" + card.id, { method: "PATCH", body: JSON.stringify({ active: false, etag: card.etag, retire: true }) });
      await loadDetail(selected);
    });
  }
  function copy(text: string) { void navigator.clipboard.writeText(text).then(() => { setCopiedText(text); setNotice("Copied."); }).catch(() => setError("Copy unavailable. Select the text to copy it manually.")); }
  function markRequestContacted(request: WalkthroughRequest) {
    void run("contact-request", async () => {
      await api("/api/admin/demo-requests/" + request.id + "/contacted", { method: "PATCH" });
      setRequests(rows => rows?.map(row => row.id === request.id ? { ...row, contacted: true } : row) ?? null);
      setNotice("Request marked as contacted.");
    });
  }

  function deleteRequest(request: WalkthroughRequest) {
    if (!window.confirm(`Delete the walkthrough request from ${request.name}?`)) return;
    void run("delete-request", async () => {
      await api("/api/admin/demo-requests/" + request.id, { method: "DELETE" });
      setRequests(rows => rows?.filter(row => row.id !== request.id) ?? null);
      setNotice("Walkthrough request deleted.");
    });
  }

  function downloadCsv() {
    if (!detail) return;
    const rows = [["label", "partner", "office", "url", "active"], ...detail.cards.map(c => [c.label, c.partnerName, c.officeName, c.url, String(c.active)])];
    const csv = rows.map(r => r.map(v => `"${(v || "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); link.download = `bridgewayrefer-cards-${detail.business.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv`; link.click(); URL.revokeObjectURL(link.href);
  }

  // Every number on the open tab counts up together once its data has loaded.
  const counts = useCountSync(tab === "financial" ? stripeFinance !== null : totals !== null, tab);
  if (state === "signin") return <main className="dashboard" id="main-content"><section className="card session-expired"><img className="session-logo" src="/brand-logo.png" alt="BridgeWayRefer" width={100} height={34} /><h1>Platform admin sign-in</h1><p>Sign in with your BridgeWay admin account.</p>{signInFailed && <p role="alert">Sign-in could not be completed. Choose your admin account and try again.</p>}<a className="session-sign-in" href="/admin/login">Continue with Microsoft</a><GoogleSignIn admin /></section></main>;
  if (state === "denied") return <main className="dashboard" id="main-content"><section className="card session-expired" role="alert"><img className="session-logo" src="/brand-logo.png" alt="BridgeWayRefer" width={100} height={34} /><h1>Access denied</h1><p>This account is not a platform administrator.</p><p>Choose an approved BridgeWay admin account to continue.</p><a className="session-sign-in" href="/admin/login">Continue with Microsoft</a><GoogleSignIn admin /><p><a href="/staff">Go to the staff dashboard</a></p><button type="button" className="secondary" onClick={() => void signOut("/admin")}>Sign out and use another account</button></section></main>;
  if (state === "loading") return <main className="dashboard" id="main-content" aria-busy="true"><section className="card session-check platform-loading"><p className="eyebrow">PLATFORM ADMIN</p><h1>Checking workspace access…</h1><DashboardSkeleton /><p role="status">Your admin session is being verified before the directory loads.</p>{error && <><p role="alert">{error}</p><button className="secondary" onClick={() => { setError(""); void loadList(); }}>Retry</button></>}</section></main>;

  const b = detail?.business.businessId === selected ? detail.business : undefined;
  const activationSteps = b && detail ? [
    { label: "Billing", ready: b.billingExempt || paid.includes(b.billingStatus), status: b.billingExempt || paid.includes(b.billingStatus) ? "Ready" : "Needs attention" },
    { label: "Receiving location", ready: detail.offices.some(office => office.active), status: detail.offices.some(office => office.active) ? "Ready" : "Needs attention" },
    { label: "Referring partner", ready: detail.partners.some(partner => partner.active), status: detail.partners.some(partner => partner.active) ? "Ready" : "Needs attention" },
    { label: "NFC card assignment", ready: detail.cards.some(card => card.active), status: detail.cards.some(card => card.active) ? "Ready" : "Needs attention" },
    { label: "Activation test", ready: Boolean(detail.lastTestReferral), status: detail.lastTestReferral ? `Received ${new Date(detail.lastTestReferral.createdAt).toLocaleString("en-US", { timeZone: "America/Denver", dateStyle: "medium", timeStyle: "short" })} MT` : detail.lastTestReferral === null ? "No test referral recorded" : "Unavailable" },
    { label: "Referral intake", ready: b.intakeOpen === true, status: typeof b.intakeOpen === "boolean" ? b.intakeOpen ? "Open" : "Closed" : "Unavailable" },
  ] : [];
  const activationReadyCount = activationSteps.filter(step => step.ready).length;
  const routingCard = detail?.cards.find(card => card.id === b?.patientCardCode && card.active);
  const routingOffice = detail?.offices.find(office => office.id === routingCard?.officeId);
  const effectiveLogo = b?.logoUrl || routingOffice?.logoUrl;
  const patientLink = b ? (session?.publicOrigin ?? "") + "/p/" + b.businessId : "";
  const checkoutOpen = Boolean(b?.checkoutExpiresAt && Date.parse(b.checkoutExpiresAt) > Date.now());
  const visibleRequests = requests?.filter(request =>
    (!requestStatus || request.contacted === (requestStatus === "contacted")) &&
    [request.name, request.businessName, request.email].some(value => value.toLowerCase().includes(requestQuery.trim().toLowerCase())));
  const sectionTitle = { businesses: "Businesses", offices: "Offices", cards: b?.name ?? "NFC cards", create: "Create business", website: "Website status", financial: "Financial overview", requests: "Walkthrough requests", signup: "Customer signup", onboarding: "Customer onboarding" }[tab];
  const isMobileOverflowSection = !(["businesses", "cards", "requests", "financial"] as readonly string[]).includes(tab);
  const query = search.trim().toLowerCase();
  const billingLabel = (business: BusinessSummary) => business.billingExempt ? "Exempt" : business.billingStatus === "not_configured" ? "Not configured" : (business.billingStatus ?? "Unknown").replaceAll("_", " ");
  const shownBusinesses = businesses.filter(business =>
    (!query || [business.name, business.businessId, business.officeName].some(value => value?.toLowerCase().includes(query))) &&
    (!billingFilter || billingLabel(business) === billingFilter) &&
    (liveFilter ? liveState(business, session) === liveFilter : !business.archived));
  if (directorySort === "newest") shownBusinesses.sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt));
  const pageSize = 12;
  const pageIndex = Math.min(directoryPage, Math.max(0, Math.ceil(shownBusinesses.length / pageSize) - 1));
  const pageStart = pageIndex * pageSize;
  const pageBusinesses = shownBusinesses.slice(pageStart, pageStart + pageSize);
  const cardSetupBusinesses = businesses.filter(business => !business.archived && !business.suspended && business.cards === 0);
  const activeBilling = businesses.filter(x => !x.archived && !x.billingExempt && x.billingStatus === "active");
  const trialingBilling = businesses.filter(x => !x.archived && !x.billingExempt && x.billingStatus === "trialing");
  const pastDueBilling = businesses.filter(x => !x.archived && !x.billingExempt && x.billingStatus === "past_due");
  const exemptBilling = businesses.filter(x => !x.archived && x.billingExempt);
  const monthlyTotal = (rows: BusinessSummary[]) => sumRevenue(rows.map(row => row.monthlyRecurringUsd));
  const activeMrr = monthlyTotal(activeBilling), trialingMrr = monthlyTotal(trialingBilling), pastDueMrr = monthlyTotal(pastDueBilling);
  const stripeRows = stripeFinance?.subscriptions ?? [];
  const liveStripeMrr = (statuses: string[]) => sumRevenue(stripeRows.filter(row => statuses.includes(row.status)).map(row => row.monthlyAmountUsd));
  const liveStripeCount = (statuses: string[]) => stripeRows.filter(row => statuses.includes(row.status)).length;
  const revenueSource = stripeFinance?.connected ? "Stripe" : "workspace records";
  const reportedActiveMrr = stripeFinance?.connected ? liveStripeMrr(["active"]) : activeMrr;
  const planTotals = businesses.filter(x => !x.archived && !x.billingExempt).reduce<Record<string, { count: number; mrr: number | null }>>((all, row) => {
    const key = row.plan === "managed-calling" ? "Managed Calling" : "Referral Workspace";
    all[key] ??= { count: 0, mrr: 0 }; all[key].count += 1; all[key].mrr = all[key].mrr === null || !Number.isFinite(row.monthlyRecurringUsd) ? null : all[key].mrr + row.monthlyRecurringUsd!; return all;
  }, {});
  const chartPlans = stripeFinance?.connected
    ? Object.entries(stripeRows.reduce<Record<string, { count: number; mrr: number | null }>>((all, row) => { const key = row.plan === "managed-calling" ? "Managed Calling" : "Referral Workspace"; all[key] ??= { count: 0, mrr: 0 }; all[key].count += 1; all[key].mrr = all[key].mrr === null || !Number.isFinite(row.monthlyAmountUsd) ? null : all[key].mrr + row.monthlyAmountUsd!; return all; }, {}))
    : Object.entries(planTotals);
  const maxPlanMrr = Math.max(1, ...chartPlans.map(([, value]) => value.mrr ?? 0));
  const pipeline = [
    { label: "Active", count: stripeFinance?.connected ? liveStripeCount(["active"]) : activeBilling.length },
    { label: "Trialing", count: stripeFinance?.connected ? liveStripeCount(["trialing"]) : trialingBilling.length },
    { label: "Past due", count: stripeFinance?.connected ? liveStripeCount(["past_due", "unpaid"]) : pastDueBilling.length },
    { label: "Exempt", count: exemptBilling.length },
  ];
  const maxPipelineCount = Math.max(1, ...pipeline.map(item => item.count));
  return <main className={`dashboard dashboard-wide admin-workspace admin-console phase-one platform-v3${railCollapsed ? " platform-rail-collapsed" : ""}`} data-workspace-material="glass" id="main-content">
    <nav id="platform-section-navigation" data-glass="rail" className="section-nav admin-tabs" aria-label="Admin sections">
      <div className="platform-brand">
        <a className="admin-rail-brand" href="/" aria-label="BridgeWayRefer home"><img src="/brand-logo.png" alt="" /></a>
        <button className="platform-collapse" type="button" aria-label={railCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-controls="platform-section-navigation" aria-expanded={!railCollapsed} onClick={() => setRailCollapsed(!railCollapsed)}>
          {railCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
      <div className="admin-navigation" id="admin-navigation">
      {([
        { label: "Workspaces", items: [["businesses", "Businesses"], ["offices", "Offices"], ["cards", "NFC cards"], ["onboarding", "Customer onboarding"], ["create", "Create business"]] },
        { label: "Platform", items: [["website", "Website status"], ["financial", "Financial"], ["requests", "Walkthrough requests"], ["signup", "Customer signup"]] },
      ] as const).map(group => <div className="admin-nav-group" key={group.label}>
        <p>{group.label}</p>
        {group.items.map(([key, label]) => {
          const Icon = adminIcons[key];
          return <button type="button" key={key} aria-label={label} title={railCollapsed ? label : undefined} aria-current={tab === key ? "page" : undefined} onClick={() => navigateAdminTab(key)}>
            <Icon size={17} aria-hidden="true" /><span>{label}</span>
          </button>;
        })}
      </div>)}
      </div>
      <a className="platform-workspace-link" href="/staff" aria-label="Business workspace"><Building2 size={17} aria-hidden="true" /><span>Business workspace</span></a>
    </nav>
    <nav data-glass="dock" className="admin-mobile-tabs" aria-label="Primary admin sections">
      {([
        ["businesses", "Business", Building2],
        ["cards", "Cards", CreditCard],
        ["requests", "Requests", Inbox],
        ["financial", "Financial", DollarSign],
      ] as const).map(([key, label, Icon]) => <button type="button" key={key} aria-current={tab === key ? "page" : undefined}
        onClick={() => navigateAdminTab(key)}>{tab === key && <DashboardIndicator group="platform-dock" />}<Icon size={20} aria-hidden="true" /><span>{label}</span></button>)}
      <button type="button" aria-haspopup="dialog" aria-expanded={moreSectionsOpen} aria-current={isMobileOverflowSection ? "page" : undefined}
        onClick={() => setMoreSectionsOpen(true)}>{isMobileOverflowSection && <DashboardIndicator group="platform-dock" />}<MoreHorizontal size={20} aria-hidden="true" /><span>More</span></button>
    </nav>
    <dialog data-glass="sheet" className="admin-more-sheet" ref={node => {
      if (!node) return;
      if (moreSectionsOpen && !node.open) node.showModal();
      if (!moreSectionsOpen && node.open) node.close();
    }} aria-labelledby="admin-more-title" onClose={() => setMoreSectionsOpen(false)}
      onClick={event => { if (event.target === event.currentTarget) setMoreSectionsOpen(false); }}>
      <div className="admin-sheet-handle" aria-hidden="true" />
      <header className="admin-more-sheet-heading">
        <div><p className="eyebrow">Platform admin</p><h2 id="admin-more-title">More sections</h2></div>
        <button type="button" className="admin-more-close" aria-label="Close sections" onClick={() => setMoreSectionsOpen(false)}><X size={20} aria-hidden="true" /></button>
      </header>
      {([
        { label: "Workspaces", items: [["offices", "Offices"], ["create", "Create business"], ["onboarding", "Customer onboarding"]] },
        { label: "Platform", items: [["website", "Website status"], ["signup", "Customer signup"]] },
      ] as const).map(group => <section className="admin-more-group" key={group.label} aria-label={group.label}>
        <h3>{group.label}</h3>
        {group.items.map(([key, label]) => {
          const Icon = adminIcons[key];
          return <button type="button" key={key} aria-current={tab === key ? "page" : undefined} onClick={() => navigateAdminTab(key)}>
            <Icon size={19} aria-hidden="true" /><span>{label}</span><ArrowRight size={17} aria-hidden="true" />
          </button>;
        })}
      </section>)}
    </dialog>
    <div className="platform-main">
    <div className="platform-topbar">
      <a href="/staff"><ChevronLeft size={14} aria-hidden="true" />Business workspace</a>
      <span>Platform console</span>
      <img className="platform-mobile-brand" src="/brand-logo.png" alt="BridgeWay Refer" />
    </div>
    <div className="admin-workspace-content">
    <CountSync value={counts}>
    {deleting && <dialog className="admin-delete-dialog" aria-labelledby="admin-delete-title"
      ref={node => { if (node && !node.open) node.showModal(); }}
      onCancel={event => { if (busy === "delete") event.preventDefault(); }}
      onClose={() => setDeleting(null)}>
      <form className="admin-field-stack" onSubmit={deleteBusiness}>
        <h2 id="admin-delete-title">Delete workspace</h2>
        <p>Delete <strong>{deleting.name}</strong> from admin and disable its staff and patient links. Existing records are retained.</p>
        <p className="hint">Workspace ID: {deleting.businessId}</p>
        <p>{deleting.hasStripeSubscription
          ? "End the linked Stripe subscription before deleting this workspace."
          : "Any open Stripe checkout must expire before deletion."}</p>
        <label htmlFor="admin-delete-name">Enter the workspace name to confirm</label>
        <input id="admin-delete-name" autoComplete="off" value={deleteName}
          onChange={event => setDeleteName(event.target.value)} disabled={busy === "delete"} />
        {deleteError && <p role="alert" className="error-message">{deleteError}</p>}
        <div className="billing-actions">
          <button type="button" className="secondary" onClick={() => setDeleting(null)} disabled={busy === "delete"}>Cancel</button>
          <button className="admin-destructive" disabled={busy === "delete" || deleteName.trim() !== deleting.name.trim()}>
            {busy === "delete" ? "Deleting..." : "Delete workspace"}
          </button>
        </div>
      </form>
    </dialog>}
    {preview?.workspace === selected && <dialog className="admin-patient-preview" aria-label="Patient form preview"
      ref={node => { if (node && !node.open) node.showModal(); }} onClose={() => setPreview(null)}>
      <form method="dialog" className="admin-preview-bar"><strong>Preview only</strong><button className="secondary">Close preview</button></form>
      <PatientForm config={preview.config} preview />
    </dialog>}
    <header className="admin-page-heading">
      <div>
        {b && tab === "cards"
          ? <button type="button" className="admin-back-link" onClick={() => setTab("businesses")}><ArrowLeft size={15} aria-hidden="true" />Back to businesses</button>
          : <p className="eyebrow">Platform admin</p>}
        <h1 ref={pageHeading} tabIndex={-1}>{sectionTitle}</h1>
      </div>
      {tab === "cards" && <label className="business-switcher-light" htmlFor="admin-workspace">Workspace
        <select id="admin-workspace" value={selected} disabled={Boolean(busy)} onChange={event => setSelected(event.target.value)}>
          <option value="">Choose a workspace</option>
          {businesses.map(business => <option key={business.businessId} value={business.businessId}>{business.name}{businesses.some(other => other.businessId !== business.businessId && other.name.toLowerCase() === business.name.toLowerCase()) ? " / " + business.businessId.slice(-10) : ""}{business.archived ? " (archived)" : ""}</option>)}
        </select>
      </label>}
      <AccountMenu account={session?.account ?? null} area="admin" platformAdmin actions={b && !b.archived ? [
        { label: "Customer inspection", onSelect: () => { setTab("cards"); setWorkspaceView("inspection"); } },
        { label: "NFC cards", onSelect: () => { setTab("cards"); setWorkspaceView("cards"); } },
        { label: "Patient form", onSelect: () => { setTab("cards"); setWorkspaceView("patient"); } },
        { label: "Workspace settings", onSelect: () => { setTab("cards"); setWorkspaceView("settings"); } },
        { label: "People and invitations", onSelect: () => { setTab("cards"); setWorkspaceView("people"); } },
      ] : []} />
    </header>
    {error && <div className="admin-error">
      <p className="error-message" role="alert">{error}</p>
      <button className="secondary" onClick={() => { setError(""); void loadList(); }}>Retry</button>
    </div>}
    <p className="hint" role="status" hidden={!notice}>{notice}</p>
    {session?.canonicalOriginReady === false && <p className="notice">Public URLs currently use {session.publicOrigin}. Coordinate the API PublicOrigin and Microsoft callback registration for https://bridgewayrefer.com before customer onboarding.</p>}
    {session && (!session.acceptingGlobally || !session.smtpConfigured || !session.stripeConfigured) && <p className="notice">{!session.acceptingGlobally && "Global intake is off (AcceptReferrals). "}{!session.smtpConfigured && "Email alerts are not configured (SMTP). "}{!session.stripeConfigured && "Stripe billing is not configured."}</p>}

    {tab === "offices" && <PlatformOffices businesses={businesses} onOpen={businessId => {
      setSelected(businessId);
      setWorkspaceView("offices");
      navigateAdminTab("cards");
    }} />}
    {tab === "website" && <section className="card" aria-labelledby="notification-health-title">
      <h2 id="notification-health-title">Referral notification failures</h2>
      {notificationError ? <p role="status">Notification status is unavailable.</p> : notificationHealth === null
        ? <p role="status">Loading notification status?</p> : !notificationHealth.length
        ? <p>No exhausted referral notifications recorded.</p>
        : <ul>{notificationHealth.map(item => <li key={item.businessId}>
          {businesses.find(business => business.businessId === item.businessId)?.name ?? "Workspace"} ? {item.failedNotifications} failed
        </li>)}</ul>}
    </section>}
    {tab === "financial" && <BillingAnomalies />}
    {tab === "financial" && !!stripeFinance?.quantityReview?.length && <section className="card" aria-labelledby="billing-review-title">
      <h2 id="billing-review-title">Billing quantity review</h2>
      <p>These differences are for review. Active offices may have billing exceptions.</p>
      <div className="table-scroll"><table className="office-table">
        <thead><tr><th scope="col">Workspace</th><th scope="col">Billed offices</th><th scope="col">Active offices</th></tr></thead>
        <tbody>{stripeFinance.quantityReview.map(row => <tr key={row.businessId}>
          <th scope="row">{businesses.find(business => business.businessId === row.businessId)?.name ?? "Unavailable"}</th>
          <td>{row.billedLocations ?? "Unavailable"}</td><td>{row.activeOffices}</td>
        </tr>)}</tbody>
      </table></div>
    </section>}
    {tab === "businesses" && totals && <section className="phase-business-summary" aria-label="Platform activity">
      <div className="phase-metrics" role="group" aria-label="Platform metrics">
        <DashboardMetric label="Businesses" tone="sage" icon={Building2} value={totals.businesses} primary />
        <DashboardMetric label="Live intake" tone="blue" icon={Inbox} value={businesses.filter(business => liveState(business, session) === "Live").length} />
        <DashboardMetric label="NFC setup needed" tone="lavender" icon={Radio} value={cardSetupBusinesses.length} />
        <DashboardMetric label="Past-due subscriptions" tone="amber" icon={CreditCard} value={pipeline[2].count} />
      </div>
    </section>}

    {tab === "onboarding" && <AdminOnboarding />}

    {tab === "signup" && <section className="card admin-signup-links" aria-label="Customer signup links">
      <div className="admin-directory-heading"><div><h2>Public signup links</h2><p className="muted">For special cases only. Each link opens a page for just that plan, and the customer creates the business themselves.</p></div></div>
      <div className="admin-signup-standard">
        <div><strong>Adding a customer? Use Customer onboarding.</strong><span>You create the business, they pay, and their account connects to it automatically.</span></div>
        <button type="button" className="admin-primary-action" onClick={() => setTab("onboarding")}>Create customer</button>
      </div>
      <div className="admin-signup-grid">{[
        { key: "workspace", name: planCopy.workspace.name, price: `From $${planCopy.workspace.fromUsd}/month`, path: "/signup?plan=workspace", detail: "Customer signs in and pays through Stripe Checkout." },
        { key: "managed-calling", name: planCopy.managedCalling.name, price: `From $${planCopy.managedCalling.fromUsd}/month`, path: "/signup?plan=managed-calling", detail: "Customer signs in and pays through Stripe Checkout." },
        { key: "corporate", name: "Corporate", price: "Custom pricing", path: "/signup?plan=corporate", detail: "No checkout. Customer requests a quote from you." },
      ].map(plan => {
        const url = new URL(plan.path, session?.publicOrigin || "https://bridgewayrefer.com").href;
        return <article className="admin-signup-tile" key={plan.key} aria-label={plan.name + " link"}>
          <p className="admin-signup-price">{plan.price}</p>
          <h3>{plan.name}</h3>
          <p className="muted">{plan.detail}</p>
          <code title={url}>{url.replace(/^https?:\/\//, "")}</code>
          <div className="admin-signup-actions">
            <button type="button" className="admin-primary-action" aria-label={`Copy ${plan.name} link`} onClick={() => copy(url)}>Copy link</button>
            <a className="secondary" href={plan.path} target="_blank" rel="noopener noreferrer" aria-label={`Preview ${plan.name} page (new tab)`}>Preview <ExternalLink size={14} aria-hidden="true" /></a>
          </div>
        </article>;
      })}</div>
    </section>}

    {tab === "requests" && <section className="card" id="admin-requests" aria-label="Walkthrough requests">
      <div className="admin-directory-heading"><div><h2>Walkthrough requests</h2><p className="muted">Everyone who filled out the Request a walkthrough form, newest first.</p></div><span className="muted">{requests ? `${requests.length} total` : ""}</span></div>
      <div className="platform-ops-toolbar">
        <input type="search" aria-label="Search walkthrough requests" placeholder="Search name, business or email" value={requestQuery} onChange={event => setRequestQuery(event.target.value)} />
        <select aria-label="Filter walkthrough status" value={requestStatus} onChange={event => setRequestStatus(event.target.value)}>
          <option value="">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option>
        </select>
        <button type="button" className="secondary" onClick={() => copy(new URL("/signup", window.location.origin).href)}>Copy signup link</button>
      </div>
      <div className="admin-table"><table className="office-table"><thead><tr><th>Received</th><th>Name</th><th>Business</th><th>Email</th><th>Phone</th><th>Notes</th><th>Status and actions</th></tr></thead><tbody>
        {(visibleRequests ?? []).map(r => <tr key={r.id}><td data-label="Received">{new Date(r.createdAt).toLocaleString()}</td><td data-label="Name">{r.name}</td><td data-label="Business">{r.businessName}</td><td data-label="Email"><a href={"mailto:" + r.email}>{r.email}</a></td><td data-label="Phone">{r.phone ? <a href={"tel:" + r.phone}>{r.phone}</a> : "—"}</td><td data-label="Notes">{r.notes || "—"}</td>
          <td data-label="Status and actions">
            <div className="admin-request-actions">
              {r.contacted ? <span className="bw-request-contacted">Contacted</span> : <button type="button" className="secondary" disabled={Boolean(busy)} onClick={() => markRequestContacted(r)}>Mark contacted</button>}
              <button type="button" className="secondary" disabled={Boolean(busy)} onClick={() => deleteRequest(r)}>Delete</button>
            </div>
          </td>
        </tr>)}
        {requests && !visibleRequests?.length && <tr><td colSpan={7}>{requests.length ? "No requests match these filters." : "No walkthrough requests yet."}</td></tr>}
        {!requests && <tr><td colSpan={7}>Loading requests…</td></tr>}
      </tbody></table></div>
    </section>}

    {tab === "financial" && <section className="admin-finance" aria-label="Financial overview">
      <div className="admin-finance-intro"><div><p className="eyebrow">REVENUE SNAPSHOT</p><h2>Subscription performance</h2><p className="muted">Recurring revenue and subscription status.</p></div><span className="admin-finance-updated">{stripeFinance?.connected ? `Stripe ${stripeFinance.mode}` : `${businesses.length} workspaces tracked`}</span></div>
      <dl className="admin-finance-metrics">
        <div className="admin-finance-primary"><DollarSign size={21} aria-hidden="true" /><dt>Active MRR</dt><dd><Revenue value={reportedActiveMrr} /><small>per month · {revenueSource}</small></dd></div>
        <div><dt>Projected ARR</dt><dd><Revenue value={reportedActiveMrr === null ? null : reportedActiveMrr * 12} /><small>active subscriptions</small></dd></div>
        <div><dt>Active subscriptions</dt><dd><DashboardCount value={stripeFinance?.connected ? liveStripeCount(["active"]) : activeBilling.length} /><small>earning workspaces</small></dd></div>
        <div><dt>At-risk MRR</dt><dd><Revenue value={stripeFinance?.connected ? liveStripeMrr(["past_due", "unpaid"]) : pastDueMrr} /><small>{stripeFinance?.connected ? liveStripeCount(["past_due", "unpaid"]) : pastDueBilling.length} past due</small></dd></div>
      </dl>
      <div className="admin-finance-charts">
        <section className="card admin-finance-chart" aria-labelledby="revenue-plan-chart-title">
          <div className="admin-directory-heading"><div><h3 id="revenue-plan-chart-title">Monthly revenue by plan</h3><p className="muted">Current recurring subscription value</p></div><span className="muted">USD</span></div>
          <div className="admin-bar-chart">{chartPlans.map(([plan, value]) => <div className="admin-bar-row" key={plan}><div className="admin-bar-label"><span>{plan}</span><strong>{value.mrr === null ? "Unavailable" : `$${value.mrr.toLocaleString()}`}</strong></div><div className="admin-bar-track"><span style={{ transform: `scaleX(${(value.mrr ?? 0) / maxPlanMrr})` }} /></div><small>{value.count} subscription{value.count === 1 ? "" : "s"}</small></div>)}{!chartPlans.length && <p className="empty">No subscriptions to chart yet.</p>}</div>
        </section>
        <section className="card admin-finance-chart" aria-labelledby="billing-status-chart-title">
          <div className="admin-directory-heading"><div><h3 id="billing-status-chart-title">Workspace billing status</h3><p className="muted">Subscription health at a glance</p></div><span className="muted">Count</span></div>
          <div className="admin-bar-chart">{pipeline.map(item => <div className="admin-bar-row" key={item.label}><div className="admin-bar-label"><span>{item.label}</span><strong>{item.count}</strong></div><div className="admin-bar-track"><span style={{ transform: `scaleX(${item.count / maxPipelineCount})` }} /></div></div>)}</div>
        </section>
      </div>
      <div className="admin-finance-grid">
        <section className="card"><div className="admin-directory-heading"><h3>Billing pipeline</h3><span className="admin-status-pill" data-live={Boolean(stripeFinance?.connected)}>{revenueSource}</span></div><dl className="admin-finance-list"><div><dt>Trialing</dt><dd>{trialingBilling.length}<span><Revenue value={trialingMrr} /> potential MRR</span></dd></div><div><dt>Past due</dt><dd>{pastDueBilling.length}<span><Revenue value={pastDueMrr} /> needs attention</span></dd></div><div><dt>Billing exempt</dt><dd>{exemptBilling.length}<span>pilot or comped workspaces</span></dd></div><div><dt>Awaiting payment</dt><dd>{businesses.filter(x => !x.archived && !x.billingExempt && !paid.includes(x.billingStatus)).length}<span>not counted in revenue</span></dd></div></dl></section>
      </div>
      <p className="hint">{stripeFinance?.connected ? `Connected to Stripe ${stripeFinance.mode} mode. Subscription totals reflect Stripe prices and quantities; use Stripe for invoices, refunds, payouts, and tax reporting.` : "Stripe is not available to this admin session yet. Configure the server-side Stripe key, price IDs, and webhook secret to connect live totals."}</p>
    </section>}

    <section className="card" id="admin-businesses" hidden={tab !== "businesses"} aria-labelledby="platform-directory-title">
      <div className="admin-directory-heading">
        <h2 id="platform-directory-title">Workspace directory</h2>
        <div className="platform-directory-actions">
          <button type="button" className="secondary" onClick={() => navigateAdminTab("create")}><Plus size={17} aria-hidden="true" />Add business</button>
          <button type="button" className="admin-primary-action" onClick={() => navigateAdminTab("onboarding")}>Onboard customer</button>
        </div>
      </div>
      <div className="admin-filters">
        <label className="platform-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search businesses</span><input id="admin-search" type="search" placeholder="Search by business name or ID" value={search} onChange={event => { setSearch(event.target.value); setDirectoryPage(0); }} /></label>
        <label className="sr-only" htmlFor="admin-state">Filter by status</label>
        <select id="admin-state" value={liveFilter} onChange={event => { setLiveFilter(event.target.value); setDirectoryPage(0); }}><option value="">Current businesses</option>{["Live", "Awaiting payment", "Intake off", "Intake closed globally", "Suspended", "Archived"].map(value => <option key={value}>{value}</option>)}</select>
        <label className="sr-only" htmlFor="admin-billing-state">Filter by billing status</label>
        <select id="admin-billing-state" value={billingFilter} onChange={event => { setBillingFilter(event.target.value); setDirectoryPage(0); }}><option value="">All billing statuses</option>{Array.from(new Set(businesses.map(billingLabel))).sort().map(value => <option key={value}>{value}</option>)}</select>
        <label className="sr-only" htmlFor="admin-sort">Sort businesses</label>
        <select id="admin-sort" value={directorySort} onChange={event => { setDirectorySort(event.target.value); setDirectoryPage(0); }}><option value="name">Business name</option><option value="newest">Newest first</option></select>
      </div>
      <div className="admin-table"><table className="office-table"><thead><tr><th scope="col">Business</th><th scope="col">Status</th><th scope="col">Billing</th><th scope="col">Cards</th><th scope="col">Link opens</th><th scope="col">Referrals</th></tr></thead><tbody>
        {pageBusinesses.map(business => {
          const status = liveState(business, session);
          const billing = billingLabel(business);
          return <tr key={business.businessId} className={business.businessId === selected ? "is-selected" : undefined}>
            <td><button className="secondary admin-business-button" onClick={() => { setSelected(business.businessId); setWorkspaceView("cards"); navigateAdminTab("cards"); }}>{business.name}<ArrowRight size={14} aria-hidden="true" /></button><small className="admin-business-id" title={business.businessId}>{business.officeName && business.officeName !== business.name ? `${business.officeName} · ` : ""}ID {business.businessId.slice(-10)}</small></td>
            <td data-label="Status"><span className="admin-status-pill" data-live={status === "Live"}>{status}</span></td>
            <td data-label="Billing"><span className="admin-status-pill platform-billing-pill" data-tone={billing === "active" ? "active" : ["past due", "unpaid", "trialing"].includes(billing) ? "attention" : undefined}>{billing}</span></td>
            <td data-label="Cards">{business.cards}</td><td data-label="Link opens">{business.taps}</td><td data-label="Referrals">{business.referrals}</td>
          </tr>;
        })}
        {!shownBusinesses.length && <tr><td colSpan={6}>{error ? "Directory unavailable." : businesses.length ? "No businesses match." : "No businesses yet. Create the first one."}</td></tr>}
      </tbody></table></div>
      <div className="platform-directory-pager">
        <span aria-live="polite">{shownBusinesses.length ? `${pageStart + 1}–${pageStart + pageBusinesses.length} of ${shownBusinesses.length} ${shownBusinesses.length === 1 ? "business" : "businesses"}` : "0 businesses"}</span>
        <div><button type="button" aria-label="Previous page" disabled={!pageIndex} onClick={() => setDirectoryPage(pageIndex - 1)}>Previous</button><button type="button" aria-label="Next page" disabled={pageStart + pageSize >= shownBusinesses.length} onClick={() => setDirectoryPage(pageIndex + 1)}>Next</button></div>
      </div>
    </section>

    {tab === "businesses" && totals && (
        <div className="workbench-admin-overview phase-business-panels">
          <div className="workbench-admin-actions">
            <h2>Needs attention</h2>
            {cardSetupBusinesses.length > 0 && <details className="platform-setup">
              <summary>Businesses without NFC cards <strong>{cardSetupBusinesses.length}</strong></summary>
              <ul>{cardSetupBusinesses.map(business => <li key={business.businessId}>
                <button type="button" onClick={() => { setSelected(business.businessId); setWorkspaceView("cards"); navigateAdminTab("cards"); }}>
                  <span>{business.name}</span><span>Issue a card</span>
                </button>
              </li>)}</ul>
            </details>}
            <button type="button" onClick={() => navigateAdminTab("financial")}>
              <span>Past-due billing</span><strong>{pipeline[2].count} →</strong>
            </button>
            <button type="button" onClick={() => navigateAdminTab("requests")}>
              <span>Walkthrough requests</span><strong>{requests ? requests.filter(request => !request.contacted).length : "Open"} →</strong>
            </button>
        </div>
          <div className="workbench-admin-billing">
            <div className="platform-billing-heading">
              <div><h2>Billing status</h2><p className="muted">Current subscription mix · {revenueSource}</p></div>
              <div className="platform-revenue"><strong><Revenue value={reportedActiveMrr} /></strong><small>Active MRR</small></div>
            </div>
            {pipeline.some(item => item.count > 0) ? <ul>{pipeline.map(item => <li key={item.label}>
              <div><span>{item.label}</span><strong>{item.count}</strong></div>
              <div className="admin-bar-track" aria-hidden="true"><span style={{ transform: `scaleX(${item.count / maxPipelineCount})` }} /></div>
            </li>)}</ul> : <p className="muted">No billing activity yet.</p>}
          </div>
        </div>
    )}

    {tab === "businesses" && totals && <section className="platform-activity" aria-labelledby="platform-activity-title">
      <h2 id="platform-activity-title">Platform activity</h2>
      <div className="phase-metrics">
        <DashboardMetric label="Link opens" tone="blue" value={totals.taps} />
        <DashboardMetric label="Cards issued" tone="lavender" value={totals.cards} />
        <DashboardMetric label="Referrals submitted" tone="sage" value={totals.referrals} />
      </div>
    </section>}

    {tab === "cards" && !b && <section className="card workspace-empty" id="admin-cards"><h2>Connect NFC cards</h2><p>{selected ? "Loading workspace..." : "Choose a workspace to issue cards, edit settings, or manage invitations."}</p></section>}
    {b?.archived && tab === "cards" && <section className="card" id="admin-cards">
      <h2>{b.name}</h2>
      <p>This business is archived. Restore it to reopen the workspace and resume its previous intake settings.</p>
      <button className="secondary" disabled={Boolean(busy)} onClick={() => updateBusiness({ archived: false })}>Restore business</button>
      <p>{checkoutOpen && b.checkoutExpiresAt
        ? "Deletion is blocked until the open checkout expires on " + new Date(b.checkoutExpiresAt).toLocaleString() + "."
        : b.hasStripeSubscription
          ? "Deletion checks Stripe for an ended subscription. Existing records are retained."
          : "Deletion disables patient links and retains existing records."}</p>
      <button className="admin-destructive" disabled={Boolean(busy) || checkoutOpen} onClick={() => requestDeletion(b)}>Delete workspace</button>
      {b.hasStripeSubscription && <AdminStripeSubscription key={b.businessId} businessId={b.businessId} />}
    </section>}
    {b && !b.archived && detail && tab === "cards" && <div id="admin-cards" className="admin-workspace-detail">
      <div className="admin-workspace-bar">
        <nav aria-label="Workspace sections" className="admin-workspace-tabs" data-glass="segmented">
          {([["cards", "Cards"], ["offices", "Offices"], ["partners", "Partners"], ["inspection", "Inspection"], ["patient", "Patient form"], ["settings", "Business settings"], ["people", "People"], ["activity", "Activity"]] as const).map(([key, label]) =>
            <button type="button" key={key} aria-current={workspaceView === key ? "page" : undefined} onClick={() => key === "activity" ? showActivity(b.businessId) : setWorkspaceView(key)}>
              {workspaceView === key && <DashboardIndicator group="admin-workspace-section" />}
              <span>{label}</span>
            </button>)}
        </nav>
        <span className="admin-status-pill" data-live={liveState(b, session) === "Live"}>{liveState(b, session)}</span>
      </div>
      {workspaceView === "offices" && <><WorkspaceDirectory key={b.businessId + "-offices"} title="Receiving offices"
        rows={detail.offices} cards={detail.cards} relationship="officeId" busy={busy} onToggle={row => updateDirectoryAccess("offices", row)} />
        <section className="card" aria-labelledby="office-create-title">
          <h2 id="office-create-title">Add receiving office</h2>
          <form className="form-grid" onSubmit={addReceivingOffice}>
            <label>Office name<input name="name" required minLength={2} maxLength={120} /></label>
            <button className="primary" disabled={Boolean(busy)}>Add office</button>
          </form>
        </section>
      </>}
      {workspaceView === "partners" && <WorkspaceDirectory key={b.businessId + "-partners"} title="Referring partners"
        rows={detail.partners} cards={detail.cards} relationship="partnerId" busy={busy} onToggle={row => updateDirectoryAccess("partners", row)} />}
      {workspaceView === "inspection" && <section className="card platform-inspection" aria-labelledby="platform-inspection-title">
        <div className="platform-inspection-banner"><div><strong>Read-only workspace summary</strong><p>Review setup and intake status for {b.name}.</p></div>
        </div>
        <h2 id="platform-inspection-title">Customer inspection</h2>
        <dl className="admin-service-list">
          <div><dt>Intake</dt><dd>{liveState(b, session)}</dd></div>
          <div><dt>Billing status</dt><dd>{b.billingExempt ? "Exempt" : b.billingStatus}</dd></div>
          <div><dt>Receiving offices</dt><dd>{detail.offices.length}</dd></div>
          <div><dt>Referring partners</dt><dd>{detail.partners.length}</dd></div>
          <div><dt>Issued cards</dt><dd>{detail.cards.length}</dd></div>
        </dl>
        <SupportInspection key={b.businessId} businessId={b.businessId} />
      </section>}
      {workspaceView === "cards" && <section className="card" aria-labelledby="activation-checklist">
        <div className="bw-activation-heading">
          <h2 id="activation-checklist">Activation checklist</h2>
          <span><DashboardCount value={activationReadyCount} /> of {activationSteps.length} ready</span>
        </div>
        <div
          className="bw-activation-progress"
          role="progressbar"
          aria-label="Workspace activation"
          aria-valuemin={0}
          aria-valuemax={activationSteps.length}
          aria-valuenow={activationReadyCount}
          aria-valuetext={`${activationReadyCount} of ${activationSteps.length} checks ready`}
        >
          <span style={{ width: `${activationSteps.length ? activationReadyCount / activationSteps.length * 100 : 0}%` }} />
        </div>
        <ol className="bw-activation-steps">
          {activationSteps.map((step, index) => (
            <li key={step.label} data-ready={step.ready}>
              <span className="bw-activation-marker" aria-hidden="true">{step.ready ? <Check size={14} /> : index + 1}</span>
              <span className="bw-activation-copy"><strong>{step.label}:</strong> {step.status}</span>
            </li>
          ))}
        </ol>
      </section>}
      {workspaceView === "cards" && <section className="card admin-card-issuer" key={b.businessId}><h2>Issue NFC cards</h2>
        <p className="muted">Copy the patient form link to NFC Tools. Choose Write, add a URL record, then tap the card against your phone.</p>
        <form className="form-grid" onSubmit={issueCards}>
          <label htmlFor="card-partner">Referring partner<select id="card-partner" name="partnerId" required defaultValue=""><option value="" disabled>Choose partner</option>{detail.partners.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="__new">+ New partner…</option></select></label>
          <label htmlFor="card-partner-name">New partner name<input id="card-partner-name" name="partnerName" maxLength={120} placeholder="Only for a new partner"/></label>
          <label htmlFor="card-office">Receiving office<select id="card-office" name="officeId" defaultValue="">{detail.offices.filter(o => o.active).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
          <label htmlFor="card-quantity">How many cards<input id="card-quantity" name="quantity" type="number" min={1} max={50} defaultValue={1}/></label>
          <label className="span-two" htmlFor="card-label">Label<input id="card-label" name="label" maxLength={80} placeholder="e.g. Dr. Lee front desk"/></label>
          <button className="primary span-two" disabled={busy === "cards"}>{busy === "cards" ? "Issuing…" : "Issue card links"}</button>
        </form>
        {issued.length > 0 && <div className="notice"><strong>Write these URLs to NFC tags:</strong>{issued.map(c => <div className="card-row" key={c.url}><div><strong>{c.label || "Card"}</strong><small>{c.url}</small></div><button className="secondary" onClick={() => copy(c.url)}>Copy</button></div>)}<button className="secondary" onClick={() => copy(issued.map(c => c.url).join("\n"))}>Copy all</button></div>}
        <div className="section-heading" style={{ marginTop: 24 }}><p className="eyebrow">ISSUED CARDS</p>{detail.cards.length > 0 && <button className="secondary" onClick={downloadCsv}>Download CSV</button>}</div>
        <div className="partner-card-list">{detail.cards.map(card => <article className="card-row" key={card.id}><div><strong>{card.label ? card.label + " · " : ""}{card.partnerName} → {card.officeName}</strong><dl className="facts">{[["Status", card.retired ? "Retired" : card.active ? "Active" : "Inactive"], ["Link opens", String(card.taps)], ["Referrals", String(card.referrals)]].map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl><small className="card-url"><a href={card.url} target="_blank" rel="noreferrer">Open patient form</a><br /><span>{card.url}</span></small></div><div className="card-row-actions"><button type="button" className="secondary v3-copy-button" onClick={() => copy(card.url)}>{copiedText === card.url ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}<span>{copiedText === card.url ? "Copied" : "Copy NFC link"}</span></button>{card.active && <button className="secondary" disabled={Boolean(busy)} onClick={() => previewCard(b, card)}>Preview patient form</button>}{!card.retired && <button className="secondary" disabled={busy === card.id} onClick={() => toggleCard(card)}>{card.active ? "Deactivate" : "Activate"}</button>}{!card.active && !card.retired && <button className="secondary" disabled={busy === card.id} onClick={() => retireCard(card)}>Retire card</button>}</div></article>)}{!detail.cards.length && <p className="empty">No cards yet.</p>}</div>
      </section>}
      {workspaceView === "patient" && <div className="admin-settings-grid">
        <section className="card">
          <h2>Patient form</h2>
          <p className="muted">Saved changes apply to this workspace's NFC cards and unique patient page.</p>
          <form key={b.businessId + ":" + b.etag} className="admin-field-stack" onSubmit={savePatientForm}>
            <label htmlFor="admin-patient-template">Default wording</label>
            <select id="admin-patient-template" name="template" defaultValue={b.patientForm?.template ?? "general"}>
              <option value="general">General referral</option>
              <option value="consultation">Orthodontic consultation</option>
            </select>
            <p className="hint">Every form uses the same layout. Leave text fields blank to use the selected wording.</p>
            <label htmlFor="admin-patient-headline">Page headline</label>
            <input id="admin-patient-headline" name="headline" maxLength={120} defaultValue={b.patientForm?.headline ?? ""} />
            <label htmlFor="admin-patient-introduction">Intro paragraph</label>
            <textarea id="admin-patient-introduction" name="introduction" rows={3} maxLength={500} defaultValue={b.patientForm?.introduction ?? ""} />
            <label htmlFor="admin-patient-form-heading">Form heading</label>
            <input id="admin-patient-form-heading" name="formHeading" maxLength={100} defaultValue={b.patientForm?.formHeading ?? ""} />
            <label htmlFor="admin-welcome">Welcome message</label>
            <textarea id="admin-welcome" name="welcomeText" rows={3} maxLength={500} defaultValue={b.welcomeText ?? ""} />
            <label htmlFor="admin-patient-submit">Submit button text</label>
            <input id="admin-patient-submit" name="submitLabel" maxLength={60} defaultValue={b.patientForm?.submitLabel ?? ""} />
            <label htmlFor="admin-patient-success">Confirmation heading</label>
            <input id="admin-patient-success" name="successHeading" maxLength={120} defaultValue={b.patientForm?.successHeading ?? ""} />
            <label htmlFor="admin-patient-website">Office website (HTTPS)</label>
            <input id="admin-patient-website" name="websiteUrl" type="url" maxLength={2048} defaultValue={b.patientForm?.websiteUrl ?? ""} />
            <label htmlFor="admin-patient-phone">Business phone</label>
            <input id="admin-patient-phone" name="phone" type="tel" maxLength={40} defaultValue={b.phone ?? ""} />
            <label htmlFor="admin-patient-card">Receiving office and partner</label>
            <select id="admin-patient-card" name="patientCardCode" defaultValue={b.patientCardCode ?? ""}>
              <option value="">Patient link disabled</option>
              {b.patientCardCode && !detail.cards.some(card => card.active && card.id === b.patientCardCode) &&
                <option value={b.patientCardCode} disabled>Previous card unavailable</option>}
              {detail.cards.filter(card => card.active).map(card => <option key={card.id} value={card.id}>
                {card.officeName} / {card.partnerName}{card.label ? " / " + card.label : ""}
              </option>)}
            </select>
            <p className="hint">Select an active card to enable this business's unique patient link.</p>
            <div className="billing-actions">
              <button className="admin-primary-action" disabled={Boolean(busy)}>Save patient form</button>
              <button type="button" className="secondary" disabled={Boolean(busy)} onClick={event => previewPatientDraft(event.currentTarget.form)}>Preview patient form</button>
            </div>
          </form>
        </section>
        <section className="card">
          <h2>Unique patient page</h2>
          {!routingCard && <p className="muted">Choose an active card and save to publish this workspace's patient page.</p>}
          <dl className="admin-service-list">
            <div><dt>Intake</dt><dd>{b.intakeOpen ? "Open" : "Closed"}</dd></div>
            <div><dt>Routing</dt><dd>{routingCard ? routingCard.officeName + " / " + routingCard.partnerName : "Choose an active card"}</dd></div>
            <div><dt>Logo</dt><dd>{effectiveLogo ? logoCheck?.url === effectiveLogo ? (logoCheck.loaded ? "Loads" : "Could not load") : "Checking" : "Office name in text"}</dd></div>
          </dl>
          {effectiveLogo && <img className="admin-business-logo" src={effectiveLogo} alt="Patient form logo"
            referrerPolicy="no-referrer" onLoad={() => setLogoCheck({ url: effectiveLogo, loaded: true })}
            onError={event => { event.currentTarget.hidden = true; setLogoCheck({ url: effectiveLogo, loaded: false }); }} key={effectiveLogo} />}
          {routingCard && <div className="admin-patient-link">
            <p className="card-url">{patientLink}</p>
            <a href={patientLink} target="_blank" rel="noreferrer">Open patient link</a>
            <button type="button" className="secondary" onClick={() => copy(new URL(patientLink, window.location.origin).href)}>Copy patient link</button>
            <button type="button" className="secondary" disabled={Boolean(busy)} onClick={() => {
              if (window.confirm("Unpublish this workspace's unique patient page? Existing NFC card links will stay active.")) updateBusiness({ patientCardCode: "" });
            }}>Unpublish patient page</button>
          </div>}
        </section>
      </div>}
      {workspaceView === "settings" && <div className="admin-settings-grid">
        <section className="card">
          <h2>Business branding</h2>
          <p className="muted">Your uploaded logo appears at the top of every patient form for this workspace.</p>
          {b.logoUrl && <img key={b.logoUrl} src={b.logoUrl} alt={b.name + " logo"} className="admin-business-logo" referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }} />}
          <div className="admin-logo-drop" data-dragging={dragging} onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
            onDrop={event => { event.preventDefault(); setDragging(false); uploadLogo(b, event.dataTransfer.files[0]); }}>
            <label htmlFor="admin-logo-file">{busy === "logo" ? "Uploading logo..." : "Drop a logo here or choose a file"}</label>
            <input id="admin-logo-file" type="file" accept="image/png,image/jpeg,image/webp" disabled={Boolean(busy)}
              onChange={event => { uploadLogo(b, event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
            <small>PNG, JPEG or WebP, up to 2 MB</small>
          </div>
          <form className="admin-field-stack" onSubmit={saveLogo} key={b.businessId + ":" + (b.logoUrl ?? "")}>
            <label htmlFor="admin-logo-url">Logo URL</label>
            <input id="admin-logo-url" name="logoUrl" defaultValue={b.logoUrl ?? ""} maxLength={2048} aria-describedby="admin-logo-help" />
            <p id="admin-logo-help" className="hint">Use an HTTPS image link. Leave blank to remove the logo.</p>
            <button className="secondary" disabled={Boolean(busy)}>Save logo</button>
          </form>
        </section>
        <section className="card"><h2>Intake and billing</h2>
          <p className="muted">Billing mode <b>{b.billingExempt ? "Exempt (comped)" : "Subscription required"}</b></p>
          {b.hasStripeSubscription
            ? <AdminStripeSubscription key={b.businessId} businessId={b.businessId} />
            : <p className="muted">No Stripe subscription linked.</p>}
          <div className="billing-actions">
            <button className="secondary" disabled={Boolean(busy)} onClick={() => updateBusiness({ acceptReferrals: !b.acceptReferrals })}>{b.acceptReferrals ? "Turn intake off" : "Turn intake on"}</button>
            <button className="secondary" disabled={busy === "update"} onClick={() => updateBusiness({ suspended: !b.suspended })}>{b.suspended ? "Reactivate business" : "Suspend business"}</button>
            <button className="secondary" disabled={busy === "update"} onClick={() => updateBusiness({ billingExempt: !b.billingExempt })}>{b.billingExempt ? "Require payment" : "Mark billing exempt"}</button>
          </div>
          <form className="inline" onSubmit={saveAlert}><label htmlFor="admin-alert">Alert email<input id="admin-alert" name="alertEmail" type="email" maxLength={254} defaultValue={b.alertEmail} key={b.etag}/></label><button className="secondary" disabled={busy === "update"}>Save</button></form>
        </section>
        <section className="card">
          <h2>Workspace access</h2>
          <p className="muted">Archiving hides the business from the default list, blocks staff access and stops new referrals. Records and billing are preserved.</p>
          <div className="billing-actions"><button className="secondary" disabled={Boolean(busy)} onClick={() => {
            if (window.confirm(`Archive ${b.name} and pause staff access and intake?`)) updateBusiness({ archived: true });
          }}>Archive business</button>
            <button className="admin-destructive" disabled={Boolean(busy) || checkoutOpen} onClick={() => requestDeletion(b)}>Delete workspace</button>
          </div>
          {checkoutOpen && <p className="hint">Delete is available after the open Stripe checkout expires.</p>}
        </section>
      </div>}
      {workspaceView === "people" && (
        <section className="card"><h2>People and invitations</h2>
          <form className="admin-invite-form" onSubmit={invite}><label htmlFor="admin-invite">Invite email<input id="admin-invite" name="email" type="email" required maxLength={254}/></label><label htmlFor="admin-invite-role">Role<select id="admin-invite-role" name="role"><option>Admin</option><option>Staff</option></select></label><button className="secondary" disabled={busy === "invite"}>Invite</button></form>
          <div className="partner-card-list">
            {detail.members.map(member => {
              const lastAdmin = member.role === "Admin" && detail.members.filter(person => person.role === "Admin").length < 2;
              return <div className="card-row" key={member.id}>
                <div><strong>{member.email}</strong><small>{member.role}{lastAdmin ? " ? Last admin" : ""}</small></div>
                <div className="card-row-actions">
                  <button className="secondary" disabled={!member.id || lastAdmin || Boolean(busy)}
                    onClick={() => updateMember(b, member, { role: member.role === "Admin" ? "Staff" : "Admin" })}>
                    {member.role === "Admin" ? "Make staff" : "Make admin"}
                  </button>
                  <button className="secondary" disabled={!member.id || lastAdmin || Boolean(busy)}
                    onClick={() => updateMember(b, member, { revoke: true })}>Remove access</button>
                </div>
              </div>;
            })}
            {detail.invitations.map(invite => <div className="card-row" key={invite.id}>
              <div><strong>{invite.email}</strong><small>{invite.role}<span aria-hidden="true"> · </span><time dateTime={invite.expiresAt}>Expires {new Date(invite.expiresAt).toLocaleDateString()}</time></small></div>
              <div className="card-row-actions">
                <button className="secondary" disabled={!invite.id || Boolean(busy)} onClick={() => updateInvitation(b, invite, true)}>Resend invite</button>
                <button className="secondary" disabled={!invite.id || Boolean(busy)} onClick={() => updateInvitation(b, invite, false)}>Revoke invite</button>
              </div>
            </div>)}
          </div>
        </section>
      )}
      {workspaceView === "activity" && <section className="card">
        <div className="admin-directory-heading"><h2>Recent activity</h2><button className="secondary" disabled={busy === "activity"} onClick={() => showActivity(b.businessId)}>Refresh</button></div>
        {activityBusiness === b.businessId && (activity.length ? <ol className="admin-service-list">
          {activity.map(event => <li key={event.id}>
            <strong>{(typeof event.action === "string" && event.action.trim() ? event.action : "Activity recorded").replace(/^platform-/, "").replaceAll("-", " ")}</strong>
            <div>{event.actor} ? <time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time></div>
          </li>)}
        </ol> : <p>No recent activity.</p>)}
      </section>}
    </div>}

    {tab === "website" && <section className="card" id="admin-website">
      <h2>Platform services</h2>
      {session && <dl className="admin-service-list">
        <div><dt>Public referral origin</dt><dd>{session.publicOrigin || "Unavailable"}</dd></div>
        <div><dt>Global referral intake</dt><dd>{session.acceptingGlobally ? "On" : "Off"}</dd></div>
        <div><dt>Referral email alerts</dt><dd>{session.smtpConfigured ? "Configured" : "Not configured"}</dd></div>
        <div><dt>Stripe billing</dt><dd>{session.stripeConfigured ? "Configured" : "Not configured"}</dd></div>
      </dl>}
      <div className="admin-site-links"><a className="text-link" href="/">Public website</a><a className="text-link" href="/staff">Staff dashboard</a></div>
    </section>}
    <div className="admin-onboarding">
      <section className="card" id="admin-create" hidden={tab !== "create"}><p className="eyebrow">ONBOARD</p><h2>Create a business</h2><p className="muted">Creates the workspace and its main office, and invites the business admin.</p>
        <form className="form-grid" onSubmit={createBusiness}>
          <label htmlFor="new-name">Business name<input id="new-name" name="name" required maxLength={120}/></label>
          <label htmlFor="new-admin">Business admin email<input id="new-admin" name="adminEmail" type="email" required maxLength={254}/></label>
          <label htmlFor="new-alert">Alert email (optional)<input id="new-alert" name="alertEmail" type="email" maxLength={254} placeholder="Defaults to admin email"/></label>
          <label className="check span-two"><input className="bw-admin-check" type="checkbox" name="billingExempt"/><span>Billing exempt (pilot or comped account). Otherwise intake opens after they subscribe.</span></label>
          <button className="primary span-two" disabled={busy === "business"}>Create business</button>
        </form>
      </section>
    </div>
    </CountSync>
    </div>
  </div></main>;
}
