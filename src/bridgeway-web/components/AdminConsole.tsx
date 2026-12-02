
"use client";
import { DashboardCount, DashboardIndicator, DashboardSkeleton } from "./DashboardMotion";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Activity, ArrowLeft, ArrowRight, Building2, ClipboardList, CreditCard, DollarSign, ExternalLink, Inbox, Menu, MoreHorizontal, Plus, Radio, UserPlus, X } from "lucide-react";
import AdminOnboarding from "./AdminOnboarding";
import { planCopy } from "../lib/plan-copy";
import GoogleSignIn from "./GoogleSignIn";
import AdminStripeSubscription from "./AdminStripeSubscription";
import PatientForm from "./PatientForm";
import AccountMenu from "./AccountMenu";
import { signOut, type Account } from "../lib/account";
import { api, ApiError, type PublicConfig, type PatientFormDesign } from "../lib/api";

type AdminSession = { email: string; account?: Account; acceptingGlobally: boolean; smtpConfigured: boolean; stripeConfigured: boolean; monthlyPriceUsd: number; publicOrigin?: string; canonicalOriginReady?: boolean };
type BusinessSummary = { businessId: string; name: string; createdAt: string; suspended: boolean; archived?: boolean; logoUrl?: string; officeName?: string; patientForm?: PatientFormDesign | null; patientCardCode?: string; welcomeText?: string; phone?: string; acceptReferrals: boolean; billingExempt: boolean; billingStatus: string; plan?: string; monthlyPriceUsd?: number; hasStripeSubscription?: boolean; intakeOpen?: boolean; checkoutExpiresAt?: string; alertEmail: string; cards: number; taps: number; referrals: number; failedAlerts?: number; etag: string };
type Totals = { businesses: number; cards: number; taps: number; referrals: number };
type StripeFinance = { connected: boolean; mode: "live" | "test"; subscriptions: { businessId: string; plan: string; status: string; monthlyAmountUsd: number; cancelAtPeriodEnd: boolean; currentPeriodEnd?: number }[] };
type AdminCard = { id: string; label: string; partnerId: string; partnerName: string; officeId?: string; officeName: string; active: boolean; createdAt: string; etag: string; url: string; taps: number; referrals: number };
type Detail = { business: BusinessSummary; lastTestReferralAt?: string; cards: AdminCard[]; partners: { id: string; name: string; active: boolean }[]; offices: { id: string; name: string; logoUrl?: string; active: boolean }[]; members: { id: string; etag: string; email: string; role: string }[]; invitations: { id: string; etag: string; email: string; role: string; expiresAt: string }[] };

const adminIcons = { businesses: Building2, cards: CreditCard, create: Plus, website: Activity, financial: DollarSign, requests: Inbox, signup: ExternalLink, onboarding: UserPlus };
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

export default function AdminConsole({ signInFailed = false }: { signInFailed?: boolean }) {
  const [tab, setTab] = useState<"businesses" | "cards" | "create" | "website" | "financial" | "requests" | "signup" | "onboarding">("businesses");
  const [navigationOpen, setNavigationOpen] = useState(false);
  const navigationToggle = useRef<HTMLButtonElement>(null);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const [requests, setRequests] = useState<WalkthroughRequest[] | null>(null);
  const [workspaceView, setWorkspaceView] = useState<"cards" | "patient" | "settings" | "people" | "activity">("cards");
  const [state, setState] = useState<"loading" | "ready" | "signin" | "denied">("loading");
  const [session, setSession] = useState<AdminSession | null>(null), [businesses, setBusinesses] = useState<BusinessSummary[]>([]), [totals, setTotals] = useState<Totals | null>(null), [stripeFinance, setStripeFinance] = useState<StripeFinance | null>(null);
  const [selected, setSelected] = useState(""), [detail, setDetail] = useState<Detail | null>(null);
  const [search, setSearch] = useState(""), [liveFilter, setLiveFilter] = useState("");
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(""), [issued, setIssued] = useState<{ label: string; url: string }[]>([]);

  const [activity, setActivity] = useState<{ id: string; createdAt: string; actor: string; action: string }[]>([]);
  const [activityBusiness, setActivityBusiness] = useState("");
  const [logoCheck, setLogoCheck] = useState<{ url: string; loaded: boolean } | null>(null);
  const [deleting, setDeleting] = useState<BusinessSummary | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<PublicConfig | null>(null);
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
  const loadDetail = useCallback(async (businessId: string) => {
    const request = ++detailRequest.current;
    if (!businessId) { setDetail(null); return; }
    try {
      const result = await api<Detail>("/api/admin/businesses/" + encodeURIComponent(businessId));
      if (request === detailRequest.current) setDetail(result);
    } catch (e) {
      if (request === detailRequest.current) fail(e);
    }
  }, [fail]);

  useEffect(() => { if (new URLSearchParams(window.location.search).has("mailbox")) setTab("onboarding"); }, []);
  useEffect(() => { void loadList(); }, [loadList]);
  useEffect(() => {
    if (state !== "ready" || (tab !== "businesses" && tab !== "requests")) return;
    let live = true;
    api<{ requests: WalkthroughRequest[] }>("/api/admin/demo-requests").then(r => { if (live) setRequests(r.requests); }).catch(e => { if (live && tab === "requests") fail(e); });
    return () => { live = false; };
  }, [tab, fail, state]);
  useEffect(() => { setIssued([]); void loadDetail(selected); }, [selected, loadDetail]);

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key); setError(""); setNotice("");
    try { await action(); } catch (e) { fail(e); } finally { setBusy(""); }
  }
  const refreshAll = async () => { await loadList(); await loadDetail(selected); };

  function navigateAdminTab(next: typeof tab) {
    setTab(next);
    setNavigationOpen(false);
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
    setPreview({
      officeName: card?.officeName || business.officeName || business.name,
      businessName: business.name,
      partnerName: card?.partnerName,
      logoUrl: business.logoUrl,
      officeLogoUrl: office?.logoUrl,
      welcomeText: draft.welcomeText,
      phone: draft.phone,
      patientForm: draft.patientForm,
      accepting: Boolean(business.intakeOpen),
    });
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
      setPreview(await api<PublicConfig>(`/api/admin/businesses/${business.businessId}/cards/${card.id}/preview`));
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
  function toggleCard(card: AdminCard) {
    void run(card.id, async () => { await api("/api/admin/cards/" + card.id, { method: "PATCH", body: JSON.stringify({ active: !card.active, etag: card.etag }) }); await loadDetail(selected); });
  }
  function copy(text: string) { void navigator.clipboard.writeText(text).then(() => setNotice("Copied.")).catch(() => setError("Copy unavailable. Select the text to copy it manually.")); }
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

  if (state === "signin") return <main className="dashboard" id="main-content"><section className="card session-expired"><img className="session-logo" src="/brand-logo.png" alt="BridgeWayRefer" width={100} height={34} /><h1>Platform admin sign-in</h1><p>Sign in with your BridgeWay admin account.</p>{signInFailed && <p role="alert">Sign-in could not be completed. Choose your admin account and try again.</p>}<a className="session-sign-in" href="/admin/login">Continue with Microsoft</a><GoogleSignIn admin /></section></main>;
  if (state === "denied") return <main className="dashboard" id="main-content"><section className="card session-expired" role="alert"><img className="session-logo" src="/brand-logo.png" alt="BridgeWayRefer" width={100} height={34} /><h1>Access denied</h1><p>This account is not a platform administrator.</p><p>Choose an approved BridgeWay admin account to continue.</p><a className="session-sign-in" href="/admin/login">Continue with Microsoft</a><GoogleSignIn admin /><p><a href="/staff">Go to the staff dashboard</a></p><button type="button" className="secondary" onClick={() => void signOut("/admin")}>Sign out and use another account</button></section></main>;
  if (state === "loading") return <main className="dashboard" id="main-content" aria-busy="true"><section className="card session-check"><p className="eyebrow">PLATFORM ADMIN</p><h1>Checking workspace access…</h1><DashboardSkeleton /><p role="status">Your admin session is being verified before the directory loads.</p>{error && <><p role="alert">{error}</p><button className="secondary" onClick={() => { setError(""); void loadList(); }}>Retry</button></>}</section></main>;

  const b = detail?.business.businessId === selected ? detail.business : undefined;
  const routingCard = detail?.cards.find(card => card.id === b?.patientCardCode && card.active);
  const routingOffice = detail?.offices.find(office => office.id === routingCard?.officeId);
  const effectiveLogo = b?.logoUrl || routingOffice?.logoUrl;
  const patientLink = b ? (session?.publicOrigin ?? "") + "/p/" + b.businessId : "";
  const checkoutOpen = Boolean(b?.checkoutExpiresAt && Date.parse(b.checkoutExpiresAt) > Date.now());
  const sectionTitle = { businesses: "Businesses", cards: b?.name ?? "NFC cards", create: "Create business", website: "Website status", financial: "Financial overview", requests: "Walkthrough requests", signup: "Customer signup", onboarding: "Customer onboarding" }[tab];
  const isMobileOverflowSection = !(["businesses", "cards", "requests", "financial"] as readonly string[]).includes(tab);
  const setupBlockers = businesses.filter(row => !row.archived && !row.suspended && (
    !row.cards || !row.acceptReferrals || (!row.billingExempt && !paid.includes(row.billingStatus))
  ));
  const deliveryFailures = businesses.filter(row => !row.archived && (row.failedAlerts ?? 0) > 0);
  const shownBusinesses = businesses.filter(x => (!search || x.name.toLowerCase().includes(search.toLowerCase())) && (liveFilter ? liveState(x, session) === liveFilter : !x.archived));
  const activeBilling = businesses.filter(x => !x.archived && !x.billingExempt && x.billingStatus === "active");
  const trialingBilling = businesses.filter(x => !x.archived && !x.billingExempt && x.billingStatus === "trialing");
  const pastDueBilling = businesses.filter(x => !x.archived && !x.billingExempt && x.billingStatus === "past_due");
  const exemptBilling = businesses.filter(x => !x.archived && x.billingExempt);
  const monthlyTotal = (rows: BusinessSummary[]) => rows.reduce((sum, row) => sum + (row.monthlyPriceUsd ?? 0), 0);
  const activeMrr = monthlyTotal(activeBilling), trialingMrr = monthlyTotal(trialingBilling), pastDueMrr = monthlyTotal(pastDueBilling);
  const stripeRows = stripeFinance?.subscriptions ?? [];
  const liveStripeMrr = (statuses: string[]) => stripeRows.filter(row => statuses.includes(row.status)).reduce((sum, row) => sum + row.monthlyAmountUsd, 0);
  const liveStripeCount = (statuses: string[]) => stripeRows.filter(row => statuses.includes(row.status)).length;
  const revenueSource = stripeFinance ? "stripe" : "workspace records";
  const planTotals = businesses.filter(x => !x.archived && !x.billingExempt).reduce<Record<string, { count: number; mrr: number }>>((all, row) => {
    const key = row.plan === "managed-calling" ? "Managed Calling" : "Referral Workspace";
    all[key] ??= { count: 0, mrr: 0 }; all[key].count += 1; all[key].mrr += row.monthlyPriceUsd ?? 0; return all;
  }, {});
  const chartPlans = stripeFinance
    ? Object.entries(stripeRows.reduce<Record<string, { count: number; mrr: number }>>((all, row) => { const key = row.plan === "managed-calling" ? "Managed Calling" : "Referral Workspace"; all[key] ??= { count: 0, mrr: 0 }; all[key].count += 1; all[key].mrr += row.monthlyAmountUsd; return all; }, {}))
    : Object.entries(planTotals);
  const maxPlanMrr = Math.max(1, ...chartPlans.map(([, value]) => value.mrr));
  const pipeline = [
    { label: "Active", count: stripeFinance ? liveStripeCount(["active"]) : activeBilling.length, color: "#287b9f" },
    { label: "Trialing", count: stripeFinance ? liveStripeCount(["trialing"]) : trialingBilling.length, color: "#5c7fc2" },
    { label: "Past due", count: stripeFinance ? liveStripeCount(["past_due", "unpaid"]) : pastDueBilling.length, color: "#c27b5c" },
    { label: "Exempt", count: exemptBilling.length, color: "#8a98a3" },
  ];
  const maxPipelineCount = Math.max(1, ...pipeline.map(item => item.count));
  return <main className="dashboard dashboard-wide admin-workspace admin-console" id="main-content">
    <button className="workspace-collapse" aria-label="Toggle admin sidebar" onClick={event => { const main = event.currentTarget.closest('main'); const collapsed = main?.classList.toggle('navigation-collapsed'); event.currentTarget.setAttribute('aria-expanded', String(!collapsed)); }} aria-expanded="true">☰</button>
    <nav className="workbench-icon-rail" aria-label="Platform shortcuts">
      <a className="workbench-mark" href="/" aria-label="BridgeWay home"><img src="/brand-mark-square.png" alt="" width={32} height={32} /></a>
      {([
        ["businesses", "Open businesses"], ["cards", "Open NFC cards"],
        ["requests", "Open walkthrough requests"], ["financial", "Open financial overview"],
      ] as const).map(([key, label]) => {
        const Icon = adminIcons[key];
        return <button key={key} type="button" aria-label={label} title={label} aria-current={tab === key ? "page" : undefined}
          onClick={() => navigateAdminTab(key)}>
          {tab === key && <DashboardIndicator group="admin-icon-rail" />}<Icon size={20} aria-hidden="true" />
        </button>;
      })}
    </nav>
    <nav className="section-nav admin-tabs" aria-label="Admin sections" onKeyDown={event => {
      if (event.key !== "Escape" || !navigationOpen) return;
      setNavigationOpen(false);
      navigationToggle.current?.focus();
    }}>
      <a className="admin-rail-brand" href="/" aria-label="BridgeWayRefer home"><img src="/brand-logo.png" alt="" /></a>
      <button className="admin-navigation-toggle" type="button" ref={navigationToggle} aria-controls="admin-navigation" aria-expanded={navigationOpen}
        onClick={() => setNavigationOpen(open => !open)}><Menu size={18} aria-hidden="true" />Sections</button>
      <div className="admin-navigation" id="admin-navigation" data-open={navigationOpen}>
      {([
        { label: "Workspaces", items: [["businesses", "Businesses"], ["cards", "NFC cards"], ["create", "Create business"], ["onboarding", "Customer onboarding"]] },
        { label: "Platform", items: [["website", "Website status"], ["financial", "Financial"], ["requests", "Walkthrough requests"], ["signup", "Customer signup"]] },
      ] as const).map(group => <div className="admin-nav-group" key={group.label}>
        <p>{group.label}</p>
        {group.items.map(([key, label]) => {
          const Icon = adminIcons[key];
          return <button type="button" key={key} aria-current={tab === key ? "page" : undefined} onClick={() => navigateAdminTab(key)}>
            {tab === key && <DashboardIndicator group="admin-primary-nav" />}<Icon size={17} aria-hidden="true" />{label}
          </button>;
        })}
      </div>)}
      </div>
    </nav>
    <nav className="admin-mobile-tabs" aria-label="Primary admin sections">
      {([
        ["businesses", "Business", Building2],
        ["cards", "Cards", CreditCard],
        ["requests", "Requests", Inbox],
        ["financial", "Financial", DollarSign],
      ] as const).map(([key, label, Icon]) => <button type="button" key={key} aria-current={tab === key ? "page" : undefined}
        onClick={() => navigateAdminTab(key)}>{tab === key && <DashboardIndicator group="admin-mobile-nav" />}<Icon size={20} aria-hidden="true" /><span>{label}</span></button>)}
      <button type="button" aria-haspopup="dialog" aria-expanded={moreSectionsOpen} aria-current={isMobileOverflowSection ? "page" : undefined}
        onClick={() => setMoreSectionsOpen(true)}>{isMobileOverflowSection && <DashboardIndicator group="admin-mobile-nav" />}<MoreHorizontal size={20} aria-hidden="true" /><span>More</span></button>
    </nav>
    <dialog className="admin-more-sheet" ref={node => {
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
        { label: "Workspaces", items: [["create", "Create business"], ["onboarding", "Customer onboarding"]] },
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
    <div className="admin-workspace-content">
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
    {preview && <dialog className="admin-patient-preview" aria-label="Patient form preview"
      ref={node => { if (node && !node.open) node.showModal(); }} onClose={() => setPreview(null)}>
      <form method="dialog" className="admin-preview-bar"><strong>Preview only</strong><button className="secondary">Close preview</button></form>
      <PatientForm config={preview} preview />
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
        { label: "Open staff dashboard", onSelect: () => { window.location.assign("/staff?workspace=" + encodeURIComponent(b.businessId)); } },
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

    {tab === "businesses" && <section className="card admin-exceptions" aria-labelledby="admin-exceptions-title">
      <h2 id="admin-exceptions-title">Needs attention</h2>
      <div className="admin-exception-grid">
        <div>
          <h3>Setup blockers <span>{setupBlockers.length}</span></h3>
          {setupBlockers.slice(0, 5).map(row => <button key={row.businessId} type="button" className="secondary" aria-label={`Review setup for ${row.name}`} onClick={() => {
            setSelected(row.businessId);
            setWorkspaceView(row.cards ? "settings" : "cards");
            navigateAdminTab("cards");
          }}>{row.name} <small>{!row.cards ? "Issue an NFC card" : !row.acceptReferrals ? "Review intake settings" : "Review payment setup"}</small></button>)}
          {!setupBlockers.length && <p>No setup blockers in the directory.</p>}
        </div>
        <div>
          <h3>Failed notifications <span>{deliveryFailures.reduce((count, row) => count + (row.failedAlerts ?? 0), 0)}</span></h3>
          {deliveryFailures.slice(0, 5).map(row => <a key={row.businessId} className="secondary" href={`/staff?workspace=${encodeURIComponent(row.businessId)}#settings`}>{row.name} <small>{row.failedAlerts} failed</small></a>)}
          {!deliveryFailures.length && <p>{session?.smtpConfigured ? "No failed notifications." : "Email delivery needs configuration."}</p>}
        </div>
        <div>
          <h3>Walkthrough requests <span>{requests?.filter(request => !request.contacted).length ?? "…"}</span></h3>
          <button type="button" className="secondary" onClick={() => navigateAdminTab("requests")}>Review requests</button>
          <button type="button" className="secondary" onClick={() => navigateAdminTab("financial")}>Past-due billing <small>{pipeline[2].count}</small></button>
        </div>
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
      <div className="card-row">
        <button type="button" className="secondary" onClick={() => copy(new URL("/signup", window.location.origin).href)}>Copy signup link</button>
      </div>
      <div className="admin-table"><table className="office-table"><thead><tr><th>Received</th><th>Name</th><th>Business</th><th>Email</th><th>Phone</th><th>Notes</th><th>Status and actions</th></tr></thead><tbody>
        {(requests ?? []).map(r => <tr key={r.id}><td data-label="Received">{new Date(r.createdAt).toLocaleString()}</td><td data-label="Name">{r.name}</td><td data-label="Business">{r.businessName}</td><td data-label="Email"><a href={"mailto:" + r.email}>{r.email}</a></td><td data-label="Phone">{r.phone ? <a href={"tel:" + r.phone}>{r.phone}</a> : "—"}</td><td data-label="Notes">{r.notes || "—"}</td>
          <td data-label="Status and actions">
            <div className="admin-request-actions">
              {r.contacted ? <span className="bw-request-contacted">Contacted</span> : <button type="button" className="secondary" disabled={Boolean(busy)} onClick={() => markRequestContacted(r)}>Mark contacted</button>}
              <button type="button" className="secondary" disabled={Boolean(busy)} onClick={() => deleteRequest(r)}>Delete</button>
            </div>
          </td>
        </tr>)}
        {requests && !requests.length && <tr><td colSpan={7}>No walkthrough requests yet.</td></tr>}
        {!requests && <tr><td colSpan={7}>Loading requests…</td></tr>}
      </tbody></table></div>
    </section>}

    {tab === "financial" && <section className="admin-finance" aria-label="Financial overview">
      <div className="admin-finance-intro"><div><p className="eyebrow">REVENUE SNAPSHOT</p><h2>Subscription performance</h2><p className="muted">Totals are connected to Stripe when configured and fall back to workspace records while Stripe is unavailable.</p></div><span className="admin-finance-updated">{stripeFinance ? `Stripe ${stripeFinance.mode}` : `${businesses.length} workspaces tracked`}</span></div>
      <dl className="admin-finance-metrics">
        <div className="admin-finance-primary"><DollarSign size={21} aria-hidden="true" /><dt>Active MRR</dt><dd><DashboardCount currency value={stripeFinance ? liveStripeMrr(["active"]) : activeMrr} /><small>per month · {revenueSource}</small></dd></div>
        <div><dt>Projected ARR</dt><dd><DashboardCount currency value={(stripeFinance ? liveStripeMrr(["active"]) : activeMrr) * 12} /><small>active subscriptions</small></dd></div>
        <div><dt>Active subscriptions</dt><dd><DashboardCount value={stripeFinance ? liveStripeCount(["active"]) : activeBilling.length} /><small>earning workspaces</small></dd></div>
        <div><dt>At-risk MRR</dt><dd><DashboardCount currency value={stripeFinance ? liveStripeMrr(["past_due", "unpaid"]) : pastDueMrr} /><small>{stripeFinance ? liveStripeCount(["past_due", "unpaid"]) : pastDueBilling.length} past due</small></dd></div>
      </dl>
      <div className="admin-finance-charts">
        <section className="card admin-finance-chart" aria-labelledby="revenue-plan-chart-title">
          <div className="admin-directory-heading"><div><h3 id="revenue-plan-chart-title">Monthly revenue by plan</h3><p className="muted">Current recurring subscription value</p></div><span className="muted">USD</span></div>
          <div className="admin-bar-chart">{chartPlans.map(([plan, value]) => <div className="admin-bar-row" key={plan}><div className="admin-bar-label"><span>{plan}</span><strong>${value.mrr.toLocaleString()}</strong></div><div className="admin-bar-track"><span style={{ transform: `scaleX(${value.mrr / maxPlanMrr})` }} /></div><small>{value.count} subscription{value.count === 1 ? "" : "s"}</small></div>)}{!chartPlans.length && <p className="empty">No subscriptions to chart yet.</p>}</div>
        </section>
        <section className="card admin-finance-chart" aria-labelledby="billing-status-chart-title">
          <div className="admin-directory-heading"><div><h3 id="billing-status-chart-title">Workspace billing status</h3><p className="muted">Subscription health at a glance</p></div><span className="muted">Count</span></div>
          <div className="admin-bar-chart">{pipeline.map(item => <div className="admin-bar-row" key={item.label}><div className="admin-bar-label"><span>{item.label}</span><strong>{item.count}</strong></div><div className="admin-bar-track"><span style={{ transform: `scaleX(${item.count / maxPipelineCount})`, background: item.color }} /></div></div>)}</div>
        </section>
      </div>
      <div className="admin-finance-grid">
        <section className="card"><div className="admin-directory-heading"><h3>Billing pipeline</h3><span className="admin-status-pill" data-live={trialingBilling.length === 0}>Live data</span></div><dl className="admin-finance-list"><div><dt>Trialing</dt><dd>{trialingBilling.length}<span>${trialingMrr.toLocaleString()} potential MRR</span></dd></div><div><dt>Past due</dt><dd>{pastDueBilling.length}<span>${pastDueMrr.toLocaleString()} needs attention</span></dd></div><div><dt>Billing exempt</dt><dd>{exemptBilling.length}<span>pilot or comped workspaces</span></dd></div><div><dt>Awaiting payment</dt><dd>{businesses.filter(x => !x.archived && !x.billingExempt && !paid.includes(x.billingStatus)).length}<span>not counted in revenue</span></dd></div></dl></section>
      </div>
      <p className="hint">{stripeFinance ? `Connected to Stripe ${stripeFinance.mode} mode. Subscription totals reflect Stripe prices and quantities; use Stripe for invoices, refunds, payouts, and tax reporting.` : "Stripe is not available to this admin session yet. Configure the server-side Stripe key, price IDs, and webhook secret to connect live totals."}</p>
    </section>}

    <section className="card" id="admin-businesses" hidden={tab !== "businesses"}>
      <div className="admin-directory-heading"><h2>Workspace directory</h2>
        <button className="admin-primary-action" onClick={() => setTab("create")}><Plus size={17} aria-hidden="true" />Add business</button>
      </div>
      <div className="admin-filters"><label className="sr-only" htmlFor="admin-search">Search businesses</label><input id="admin-search" type="search" placeholder="Search businesses" value={search} onChange={e => setSearch(e.target.value)} /><label className="sr-only" htmlFor="admin-state">Filter by status</label><select id="admin-state" value={liveFilter} onChange={e => setLiveFilter(e.target.value)}><option value="">Current businesses</option>{["Live", "Awaiting payment", "Intake off", "Intake closed globally", "Suspended", "Archived"].map(v => <option key={v}>{v}</option>)}</select></div>
      <div className="admin-table"><table className="office-table"><thead><tr><th>Business</th><th>Status</th><th>Billing</th><th>Cards</th><th>Card taps</th><th>Referrals</th></tr></thead><tbody>
        {shownBusinesses.map(x => <tr key={x.businessId} className={x.businessId === selected ? "is-selected" : undefined}><td><button className="secondary admin-business-button" onClick={() => { setSelected(x.businessId); setWorkspaceView("cards"); setTab("cards"); }}>{x.name}<ArrowRight size={14} aria-hidden="true" /></button><small className="admin-business-id" title={x.businessId}>ID {x.businessId.slice(-10)}</small></td><td data-label="Status"><span className="admin-status-pill" data-live={liveState(x, session) === "Live"}>{liveState(x, session)}</span></td><td data-label="Billing">{x.billingExempt ? "Exempt" : x.billingStatus === "not_configured" ? "Not configured" : (x.billingStatus ?? "Unknown").replaceAll("_", " ")}</td><td data-label="Cards">{x.cards}</td><td data-label="Card taps">{x.taps}</td><td data-label="Referrals">{x.referrals}</td></tr>)}
        {!shownBusinesses.length && <tr><td colSpan={6}>{error ? "Directory unavailable." : businesses.length ? "No businesses match." : "No businesses yet. Create the first one."}</td></tr>}
      </tbody></table></div>
    </section>

    {tab === "businesses" && totals && <section className="card" aria-label="Platform activity">
      <h2>Platform activity</h2>
      <dl className="workbench-metrics">
        <div><dt>Card form opens</dt><dd><DashboardCount value={totals.taps} /></dd></div>
        <div><dt>NFC cards issued</dt><dd><DashboardCount value={totals.cards} /></dd></div>
        <div><dt>Referrals submitted</dt><dd><DashboardCount value={totals.referrals} /></dd></div>
      </dl>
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
        <nav aria-label="Workspace sections" className="admin-workspace-tabs">
          {([["cards", "Cards"], ["patient", "Patient form"], ["settings", "Business settings"], ["people", "People"], ["activity", "Activity"]] as const).map(([key, label]) =>
            <button type="button" key={key} aria-current={workspaceView === key ? "page" : undefined} onClick={() => key === "activity" ? showActivity(b.businessId) : setWorkspaceView(key)}>{label}</button>)}
        </nav>
        <span className="admin-status-pill" data-live={liveState(b, session) === "Live"}>{liveState(b, session)}</span>
      </div>
      {workspaceView === "cards" && <section className="card admin-activation" aria-label="Workspace activation">
        <h2>Activation checklist</h2>
        <ul>
          <li>Billing: {b.billingExempt || paid.includes(b.billingStatus) ? "Ready" : "Awaiting setup"}</li>
          <li>Receiving location: {detail.offices.some(office => office.active) ? "Ready" : "Add a location"}</li>
          <li>Referring partner: {detail.partners.some(partner => partner.active) ? "Ready" : "Add a partner"}</li>
          <li>NFC card assignment: {detail.cards.some(card => card.active) ? "Ready" : "Issue and activate a card"}</li>
          <li>Referral intake: {b.intakeOpen ? "Open" : "Closed"}</li>
          <li>Test referral: {detail.lastTestReferralAt ? `Received ${new Date(detail.lastTestReferralAt).toLocaleDateString()}` : "Pending"}</li>
        </ul>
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
        <div className="partner-card-list">{detail.cards.map(card => <article className="card-row" key={card.id}><div><strong>{card.label ? card.label + " · " : ""}{card.partnerName} → {card.officeName}</strong><dl className="facts">{[["Status", card.active ? "Active" : "Inactive"], ["Taps", String(card.taps)], ["Referrals", String(card.referrals)]].map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl><small className="card-url"><a href={card.url} target="_blank" rel="noreferrer">Open patient form</a><br /><span>{card.url}</span></small></div><div className="card-row-actions"><button className="secondary" onClick={() => copy(card.url)}>Copy NFC link</button>{card.active && <button className="secondary" disabled={Boolean(busy)} onClick={() => previewCard(b, card)}>Preview patient form</button>}<button className="secondary" disabled={busy === card.id} onClick={() => toggleCard(card)}>{card.active ? "Deactivate" : "Activate"}</button></div></article>)}{!detail.cards.length && <p className="empty">No cards yet.</p>}</div>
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
          <div className="billing-actions"><button className="secondary" disabled={Boolean(busy)} onClick={() => updateBusiness({ acceptReferrals: !b.acceptReferrals })}>{b.acceptReferrals ? "Turn intake off" : "Turn intake on"}</button><button className="secondary" disabled={busy === "update"} onClick={() => updateBusiness({ suspended: !b.suspended })}>{b.suspended ? "Reactivate business" : "Suspend business"}</button><button className="secondary" disabled={busy === "update"} onClick={() => updateBusiness({ billingExempt: !b.billingExempt })}>{b.billingExempt ? "Require payment" : "Mark billing exempt"}</button></div>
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
          <label className="check span-two"><input type="checkbox" name="billingExempt"/><span>Billing exempt (pilot or comped account). Otherwise intake opens after they subscribe.</span></label>
          <button className="primary span-two" disabled={busy === "business"}>Create business</button>
        </form>
      </section>
    </div>
    </div>
  </main>;
}
