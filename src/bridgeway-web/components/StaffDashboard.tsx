"use client";
import { CountSync, DashboardIndicator, useCountSync } from "./DashboardMotion";
import { SessionLoader } from "./SessionLoader";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from "react";
import { motionPreset } from "../lib/motion";
import { motion, AnimatePresence } from "motion/react";
import { useReducedMotionPreference } from "../lib/reduced-motion";
import { useSectionExit } from "../lib/section-exit";
import { Check, Clock3, CreditCard, Ellipsis, Inbox, LayoutDashboard, LogOut, Network, PlayCircle, Radio, Settings, Shield, Users, type LucideIcon } from "lucide-react";
import AccountMenu from "./AccountMenu";
import AuthSlab from "./AuthSlab";
import GoogleSignIn, { ProviderButton } from "./GoogleSignIn";
import { DashboardMetric, MetricChange } from "./DashboardMetric";
import { signOut as sharedSignOut, type Account } from "../lib/account";
import { api, ApiError, boardColumnOf, boardColumns, contactKindLabels, contactOutcomeLabels, statuses, workspaceKey, type Alerts, type BoardColumnId, type Business, type Partner, type Referral, type ReferralActivity, type ReferralHistory, type ReferralTotals, type Report, type PublicConfig } from "../lib/api";
import ReferralBoard, { lastOutreachText, referralDisplayName } from "./ReferralBoard";
import { useTransitionDialog, type TransitionResult } from "./TransitionDialog";
import FollowUpEditor from "./FollowUpEditor";
import { isOverdue as overdueReferral } from "../lib/follow-up";
import { inDemo } from "../lib/demo";
import StaffInvitation from "./StaffInvitation";
import WorkspaceOverview from "./WorkspaceOverview";
import PatientForm from "./PatientForm";
import { CopyButton } from "./CopyButton";
import { useConfirm } from "./ConfirmDialog";
import { useStaffWalkthrough } from "./StaffWalkthrough";
import { walkthroughVideo } from "../lib/walkthrough-video";
import { markSession, rememberReturn, restoreReturn, useHistoryDismiss } from "../lib/navigation";

type ReceivingOffice = { id: string; name: string; active: boolean; etag?: string; alertEmail?: string };

type CardLink = { id: string; partnerId: string; partnerName: string; officeId?: string; officeName: string; active: boolean; etag: string; url: string };
type Member = { id: string; name: string; email: string; role: string; etag: string };
type BusinessProfile = { referralFormUrl?: string | null; name: string; officeName: string; welcomeText: string; phone: string; logoUrl: string; acceptReferrals: boolean; accepting: boolean; suspended: boolean; alertEmail: string; billingStatus: string; monthlyPriceUsd: number; etag: string };
const billingStatusLabels: Record<string, string> = { active: "Active", trialing: "Trial", past_due: "Payment failed", canceled: "Canceled", unpaid: "Unpaid", incomplete: "Payment incomplete", incomplete_expired: "Payment expired", paused: "Paused", not_configured: "No subscription yet", none: "No subscription yet" };
function billingStatusLabel(billing: Billing | null | undefined) {
  if (!billing) return "Loading";
  if (billing.billingExempt) return "Covered by BridgeWay";
  return billingStatusLabels[billing.status] ?? (billing.status ? billing.status.replaceAll("_", " ") : "Unknown");
}
type Billing = { plan?: string; amountUsd: number; configuredUnitAmountUsd?: number; unitAmountUsd?: number | null; monthlyRecurringUsd?: number | null; monthlyDiscountUsd?: number; billedLocations?: number | null; interval: string; status: string; billingExempt: boolean; renewalAt?: string; cancelAtPeriodEnd: boolean; configured: boolean; managedCallingConfigured?: boolean; testMode: boolean; customerLinked: boolean };
type Invitation = { id: string; email: string; role: string; state: string; expiresAt: string; etag: string };
type Session = { testMode?: boolean; businessId?: string | null; role: string; businesses: Business[]; account?: Account; platformAdmin?: boolean };

const NAV_ICONS: Record<string, LucideIcon> = {
  settings: Settings,
  overview: LayoutDashboard,
  inbox: Inbox,
  management: Network,
  access: Users,
  billing: CreditCard,
  admin: Shield,
  more: Ellipsis,
  signout: LogOut,
  video: PlayCircle,
};
function referralNextAction(r: Referral) {
  if (["Completed", "Won", "Closed"].includes(r.status)) return r.status;
  if (r.nextAction) return r.nextAction;
  switch (r.status) {
    case "New": return "Contact within one business day";
    case "Contacted": return "Agree on a next step";
    case "Scheduled": return "Confirm the next step";
    default: return r.status;
  }
}

function WorkspaceHeading({ title, description, id }: { title: string; description: string; id?: string }) {
  return <header className="v3-section-heading"><h1 id={id} tabIndex={-1}>{title}</h1><p>{description}</p></header>;
}

function NavIcon({ name }: { name: string }) {
  const Icon = NAV_ICONS[name];
  return Icon ? <Icon className="staff-nav-icon" size={20} strokeWidth={1.65} aria-hidden="true" /> : null;
}

/** The business's own logo (the one on its patient form) when it has one, otherwise BridgeWay's. */
function WorkspaceLogo({ url, name, decorative = false }: { url?: string; name: string; decorative?: boolean }) {
  const [failedUrl, setFailedUrl] = useState("");
  const logo = url?.trim();
  if (logo && logo !== failedUrl) {
    return <img key={logo} src={logo} alt={decorative ? "" : name} referrerPolicy="no-referrer" onError={() => setFailedUrl(logo)} />;
  }
  return <img src="/brand-logo.png" alt={decorative ? "" : "BridgeWayRefer"} width={1508} height={518} />;
}

export default function StaffPage({ signedOut = false, demo = false }: { signedOut?: boolean; demo?: boolean }) {
  if (demo) return <StaffDashboard signedOut={false} />;
  return <StaffInvitation><StaffDashboard signedOut={signedOut} /></StaffInvitation>;
}

/** signedOut: the server saw no session cookie, so open on sign-in instead of the session check. */
function StaffDashboard({ signedOut }: { signedOut: boolean }) {
  const [preview, setPreview] = useState<{ workspace: string; config: PublicConfig } | null>(null);
  const [referrals, setReferrals] = useState<Referral[]>([]), [partners, setPartners] = useState<Partner[]>([]), [cards, setCards] = useState<CardLink[]>([]), [members, setMembers] = useState<Member[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]), [profile, setProfile] = useState<BusinessProfile | null>(null), [billing, setBilling] = useState<Billing | null>(null), [invitations, setInvitations] = useState<Invitation[]>([]), [alerts, setAlerts] = useState<Alerts | null>(null), [report, setReport] = useState<Report | null>(null);
  const [month, setMonth] = useState(""), [workspace, setWorkspace] = useState(""), [partnerFilter, setPartnerFilter] = useState(""), [query, setQuery] = useState(""), [fromDate, setFromDate] = useState(""), [toDate, setToDate] = useState("");
  const [checkoutPlan, setCheckoutPlan] = useState<"workspace" | "managed-calling">("workspace");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavigation, setMobileNavigation] = useState(false);
  const [setupStep, setSetupStep] = useState(0);
  const [pendingRows, setPendingRows] = useState<Set<string>>(() => new Set());
  const [confirm, confirmDialog] = useConfirm();
  const [askTransition, transitionDialog] = useTransitionDialog();
  const walkthrough = useStaffWalkthrough();
  const [inboxView, setInboxView] = useState<"board" | "list">("board");
  useEffect(() => { try { if (localStorage.getItem("bridgeway:referral-view") === "list") setInboxView("list"); } catch { /* Storage is optional. */ } }, []);
  function chooseInboxView(view: "board" | "list") { setInboxView(view); try { localStorage.setItem("bridgeway:referral-view", view); } catch { /* Storage is optional. */ } }
  useEffect(() => {
    const query = window.matchMedia("(max-width: 860px)");
    const update = () => setMobileNavigation(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const sidebarTrigger = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const [activeSection, setActiveSection] = useState("inbox");
  // The menu follows activeSection at once; the content keeps the old section briefly so it can blur out.
  const { shown: shownSection, leaving: sectionLeaving, armExit } = useSectionExit(activeSection);
  const [sandboxMode, setSandboxMode] = useState(false);
  const [platformAdmin, setPlatformAdmin] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [session, setSession] = useState<"loading" | "active" | "expired" | "denied">(signedOut ? "expired" : "loading"), [busy, setBusy] = useState(""), [refreshing, setRefreshing] = useState(false);
  const reducedMotion = useReducedMotionPreference();
  const [detailId, setDetailId] = useState(""), [history, setHistory] = useState<Record<string, ReferralHistory[]>>({}), [activity, setActivity] = useState<Record<string, ReferralActivity[]>>({}), [timelineView, setTimelineView] = useState<"all" | "contact" | "history">("all"), [inviteLink, setInviteLink] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null), [unresolvedOnly, setUnresolvedOnly] = useState(false);
  const [totals, setTotals] = useState<ReferralTotals | null>(null), [attentionOnly, setAttentionOnly] = useState(false);
  const searchRef = useRef("");
  const [due, setDue] = useState("");
  const [officeFilter, setOfficeFilter] = useState("");
  const [offices, setOffices] = useState<ReceivingOffice[]>([]);
  const [statusFilter, setStatusFilter] = useState(""), [ownerFilter, setOwnerFilter] = useState("");
  const [readView, setReadView] = useState<"All" | "Unread" | "Read">("All");
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const readKey = workspace ? `bridgeway:referral-read:${workspace}` : "";

  useEffect(() => {
    try {
      const saved: unknown = readKey ? JSON.parse(localStorage.getItem(readKey) ?? "[]") : [];
      setReadIds(new Set(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : []));
    } catch {
      setReadIds(new Set());
    }
  }, [readKey]);
  const [savedReferral, setSavedReferral] = useState<{ id: string; revision: number }>();
  const [historyError, setHistoryError] = useState("");
  const historyRequest = useRef(0);
  const historyController = useRef<AbortController | null>(null);
  const detailTrigger = useRef<HTMLElement | null>(null);
  const detailPressedOutside = useRef(false);
  const detailOrigin = useRef("50%");
  const analyticsLoaded = useRef({ workspace: "", month: "", at: 0 });
  const generation = useRef(0), stopped = useRef(false), selectedMonth = useRef(""), workspaceRef = useRef(""), loading = useRef<{ month: string; workspace: string; controller: AbortController } | null>(null);
  const clearWorkspaceData = useCallback(() => {
    setReferrals([]); setTotals(null); setReport(null); setPartners([]); setOffices([]);
    setCards([]); setMembers([]); setProfile(null); setBilling(null); setCheckoutPlan("workspace");
    setAlerts(null); setInvitations([]); setNextCursor(null); setHistory({}); setActivity({}); setDetailId("");
    setPreview(null); setInviteLink(""); setSavedReferral(undefined); setPendingRows(new Set());
    setHistoryError(""); setNotice(""); setSetupStep(0);
    setReadView("All");
    detailTrigger.current = null;
    historyController.current?.abort();
    historyRequest.current++;
  }, []);

  const handleError = useCallback((e: unknown) => {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
      stopped.current = true; generation.current++; loading.current?.controller.abort(); clearWorkspaceData(); setSession(e.status === 401 ? "expired" : "denied");
    } else setError(e instanceof Error ? e.message : "Service unavailable. Please try again.");
  }, [clearWorkspaceData]);

  const refresh = useCallback(async (refreshAnalytics = true) => {
    const requestMonth = selectedMonth.current, requestWorkspace = workspaceRef.current, requestSearch = searchRef.current;
    if (stopped.current || (loading.current?.month === requestMonth && loading.current.workspace === requestWorkspace && !loading.current.controller.signal.aborted)) return;
    loading.current?.controller.abort();
    const controller = new AbortController(), request = ++generation.current;
    loading.current = { month: requestMonth, workspace: requestWorkspace, controller }; setRefreshing(true);
    const current = () => request === generation.current && !stopped.current && !controller.signal.aborted && requestMonth === selectedMonth.current && requestWorkspace === workspaceRef.current && requestSearch === searchRef.current;
    const options = { signal: controller.signal };
    try {
      const auth = await api<Session & { ok: boolean }>("/api/staff/session", options);
      if (!current()) return;
      const available = auth.businesses || []; setBusinesses(available); setSession("active"); setPlatformAdmin(Boolean(auth.platformAdmin)); setSandboxMode(Boolean(auth.testMode)); setAccount(auth.account ?? null);
      if (!auth.businessId) {
        clearWorkspaceData();
        if (requestWorkspace && !available.some(b => b.businessId === requestWorkspace)) {
          workspaceRef.current = ""; localStorage.removeItem(workspaceKey()); setWorkspace("");
        }
        setError("");
        return;
      }
      if (auth.businessId !== workspaceRef.current) {
        clearWorkspaceData();
        workspaceRef.current = auth.businessId; localStorage.setItem(workspaceKey(), auth.businessId); setWorkspace(auth.businessId);
        return;
      }
      if (available.find(b => b.businessId === auth.businessId)?.signupPending) {
        setReferrals([]);
        setReport(null);
        const pendingBilling = await api<Billing>("/api/staff/billing", options);
        if (current()) { setBilling(pendingBilling); setCheckoutPlan(pendingBilling.plan === "managed-calling" ? "managed-calling" : "workspace"); setError(""); }
        return;
      }
      const admin = auth.role === "Admin";
      const inbox = await api<{ referrals: Referral[]; limited: boolean; nextCursor?: string; totals?: ReferralTotals | null }>("/api/staff/referrals" + (requestSearch ? "?" + requestSearch : ""), options);
      if (!current()) return;
      setReferrals(inbox.referrals); setTotals(inbox.totals ?? null); setNextCursor(inbox.nextCursor || null); setError("");

      const panelResults = await Promise.allSettled([
        api<{ partners: Partner[] }>("/api/staff/partners", options), api<{ cards: CardLink[] }>("/api/staff/cards", options), api<{ members: Member[] }>("/api/staff/members", options), api<BusinessProfile>("/api/staff/business/profile", options), api<Billing>("/api/staff/billing", options), api<Alerts>("/api/staff/alerts", options), admin ? api<{ invitations: Invitation[] }>("/api/staff/invitations", options) : Promise.resolve({ invitations: [] }),
        api<{ offices: ReceivingOffice[] }>("/api/staff/offices", options),
      ]);
      if (!current()) return;
      const [partnerData, cardData, memberData, profileData, billingData, alertData, inviteData, officeData] = panelResults;
      if (officeData.status === "fulfilled") setOffices(officeData.value.offices ?? []);
      if (partnerData.status === "fulfilled") setPartners(partnerData.value.partners);
      if (cardData.status === "fulfilled") setCards(cardData.value.cards);
      if (memberData.status === "fulfilled") setMembers(memberData.value.members);
      if (profileData.status === "fulfilled") setProfile(profileData.value);
      if (billingData.status === "fulfilled") { setBilling(billingData.value); setCheckoutPlan(billingData.value.plan === "managed-calling" ? "managed-calling" : "workspace"); }
      if (alertData.status === "fulfilled") setAlerts(alertData.value);
      if (inviteData.status === "fulfilled") setInvitations(inviteData.value.invitations);
      const panelError = panelResults.find(result => result.status === "rejected");
      if (panelError?.status === "rejected" && panelError.reason instanceof ApiError && (panelError.reason.status === 401 || panelError.reason.status === 403)) { handleError(panelError.reason); return; }

      if (!refreshAnalytics && analyticsLoaded.current.workspace === workspaceRef.current && analyticsLoaded.current.month === requestMonth && Date.now() - analyticsLoaded.current.at < 300000) return;
      try {
        const analytics = await api<Report>("/api/staff/analytics" + (requestMonth ? "?month=" + requestMonth : ""), options);
        if (current()) { analyticsLoaded.current = { workspace: workspaceRef.current, month: requestMonth, at: Date.now() }; setReport(analytics); if (!panelError) setError(""); else setError("The inbox is available, but some optional dashboard panels could not be loaded."); }
      } catch (e) {
        if (current()) {
          if (e instanceof ApiError && (e.status === 401 || e.status === 403)) handleError(e);
          else setError(e instanceof Error ? e.message : "Overview numbers could not be loaded. The inbox remains available.");
        }
      }
    } catch (e) { if (current()) handleError(e); }
    finally { if (loading.current?.controller === controller) { loading.current = null; setRefreshing(false); } }
  }, [clearWorkspaceData, handleError]);

  useEffect(() => {
    if (!inDemo()) restoreReturn("/staff");
    const params = new URLSearchParams(window.location.search), invitedWorkspace = params.get("workspace"), storedWorkspace = localStorage.getItem(workspaceKey()) || "";
    const initial = invitedWorkspace || storedWorkspace; workspaceRef.current = initial;
    if (initial) { localStorage.setItem(workspaceKey(), initial); setWorkspace(initial); }
  }, []);
  useEffect(() => {
    void refresh();
    const visibleRefresh = () => { if (document.visibilityState === "visible") void refresh(false); };
    const timer = setInterval(visibleRefresh, 60000);
    document.addEventListener("visibilitychange", visibleRefresh); window.addEventListener("focus", visibleRefresh); window.addEventListener("pageshow", visibleRefresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", visibleRefresh); window.removeEventListener("focus", visibleRefresh); window.removeEventListener("pageshow", visibleRefresh); generation.current++; loading.current?.controller.abort(); loading.current = null; };
  }, [month, workspace, refresh]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (partnerFilter) params.set("partner", partnerFilter);
      if (officeFilter) params.set("office", officeFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (ownerFilter) params.set("owner", ownerFilter);
      if (due) params.set("due", due);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      if (unresolvedOnly) params.set("unresolved", "true");
      if (attentionOnly) params.set("attention", "true");
      const next = params.toString();
      if (next === searchRef.current) return;
      searchRef.current = next; generation.current++; loading.current?.controller.abort();
      setNextCursor(null); setReferrals([]); setTotals(null); void refresh(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, partnerFilter, officeFilter, statusFilter, ownerFilter, due, fromDate, toDate, unresolvedOnly, attentionOnly, refresh]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const focusFrame = requestAnimationFrame(() => sidebar.current?.querySelector<HTMLElement>("nav a[aria-current]:not([data-dock-link]), nav a:not([data-dock-link]), .staff-sheet-close, .account-menu-button, .staff-sidebar-signout")?.focus());
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSidebarOpen(false);
      sidebarTrigger.current?.focus();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      cancelAnimationFrame(focusFrame);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [sidebarOpen]);

  async function loadMore() {
    if (!nextCursor || busy === "more" || refreshing) return;
    const requestWorkspace = workspaceRef.current, requestSearch = searchRef.current, requestGeneration = generation.current;
    const params = new URLSearchParams(requestSearch); params.set("cursor", nextCursor); setBusy("more");
    try {
      const page = await api<{ referrals: Referral[]; nextCursor?: string; limited: boolean }>("/api/staff/referrals?" + params);
      if (requestWorkspace !== workspaceRef.current || requestSearch !== searchRef.current || requestGeneration !== generation.current) return;
      setReferrals(current => [...new Map([...current, ...page.referrals].map(row => [row.id, row])).values()]);
      setNextCursor(page.nextCursor || null);
    } catch (failure) { if (requestWorkspace === workspaceRef.current && requestGeneration === generation.current) handleError(failure); }
    finally { setBusy(""); }
  }
  async function retryAlert(id: string) {
    setBusy("retry"); setError("");
    try { await api("/api/staff/alerts/" + encodeURIComponent(id) + "/retry", { method: "POST", body: "{}" }); await refresh(); setNotice("Alert queued for another delivery attempt."); }
    catch (failure) { handleError(failure); } finally { setBusy(""); }
  }
  async function notifyReferral(id: string) {
    setBusy("notify"); setError("");
    try { await api("/api/staff/referrals/" + encodeURIComponent(id) + "/notify", { method: "POST", body: "{}" }); await refresh(); setNotice("Missing notification queued."); }
    catch (failure) { handleError(failure); } finally { setBusy(""); }
  }
  function selectMonth(value: string) { if (value === selectedMonth.current) return; selectedMonth.current = value; generation.current++; loading.current?.controller.abort(); setMonth(value); }
  function selectWorkspace(value: string) {
    if (value === workspaceRef.current) return;
    clearWorkspaceData();
    clearFilters();
    searchRef.current = "";
    selectedMonth.current = "";
    setMonth("");
    workspaceRef.current = value; generation.current++; loading.current?.controller.abort(); setWorkspace(value); setSession("loading"); setError("");
    if (value) localStorage.setItem(workspaceKey(), value); else localStorage.removeItem(workspaceKey());
  }
  // Only the row being saved is locked; other rows stay editable.
  function setRowPending(id: string, pending: boolean) {
    setPendingRows(current => {
      const next = new Set(current);
      if (pending) next.add(id); else next.delete(id);
      return next;
    });
  }
  async function refreshAfterMutation() {
    // A poll that started before the write would return stale rows; restart it.
    loading.current?.controller.abort();
    await refresh(false);
  }
  async function changeStatus(referral: Referral, status: string, closeReason?: string) {
    setRowPending(referral.id, true); setError("");
    try { await api("/api/staff/referrals/" + referral.id, { method: "PATCH", body: JSON.stringify({ status, etag: referral.etag, closeReason: closeReason || null }) }); await refreshAfterMutation(); setSavedReferral(previous => ({ id: referral.id, revision: (previous?.revision ?? 0) + 1 })); setNotice(status === "Closed" ? "Referral closed." : `Referral moved to ${status}.`); if (detailId === referral.id) await loadHistory(referral.id); }
    catch (e) { handleError(e); if (e instanceof ApiError && e.status === 409) await refreshAfterMutation(); } finally { setRowPending(referral.id, false); }
  }
  async function saveActivity(referral: Referral, result: Extract<TransitionResult, { mode: "outreach" | "note" }>) {
    setRowPending(referral.id, true); setError("");
    const payload = { clientId: crypto.randomUUID(), kind: result.mode === "note" ? "note" : result.kind, outcome: result.mode === "note" ? null : result.outcome, body: result.body, etag: referral.etag };
    try {
      const saved = await api<{ statusChanged?: boolean }>("/api/staff/referrals/" + encodeURIComponent(referral.id) + "/activity", { method: "POST", body: JSON.stringify(payload) });
      await refreshAfterMutation(); setSavedReferral(previous => ({ id: referral.id, revision: (previous?.revision ?? 0) + 1 }));
      setNotice(result.mode === "note" ? "Note saved." : saved.statusChanged ? "Outreach saved. Referral moved to Contacted." : referral.status === "New" ? "Outreach saved. Referral stays in To Do, waiting on a reply." : "Outreach saved.");
      if (detailId === referral.id) await loadHistory(referral.id);
    } catch (e) { handleError(e); if (e instanceof ApiError && e.status === 409) await refreshAfterMutation(); } finally { setRowPending(referral.id, false); }
  }
  async function logContact(referral: Referral, mode: "outreach" | "note", moving = false) {
    const result = await askTransition(mode === "note" ? { mode, name: referralDisplayName(referral) } : { mode, name: referralDisplayName(referral), moving });
    if (result?.mode === "outreach" || result?.mode === "note") await saveActivity(referral, result);
  }
  async function resolveReferral(referral: Referral) {
    const result = await askTransition({ mode: "resolve", name: referralDisplayName(referral) });
    if (result?.mode === "resolve") await changeStatus(referral, result.status, result.reason);
  }
  /** Board drops follow Jira-style transition screens: each column asks only what its move needs. */
  async function moveOnBoard(referral: Referral, to: BoardColumnId) {
    const from = boardColumnOf(referral.status), name = referralDisplayName(referral);
    if (to === from) return;
    if (to === "completed") return resolveReferral(referral);
    if (to === "progress" && from === "todo") return logContact(referral, "outreach", true);
    if (to === "progress") {
      const result = await askTransition({ mode: "stage", name, title: "Reopen referral", stages: boardColumns[1].statuses });
      if (result?.mode === "stage") await changeStatus(referral, result.status);
      return;
    }
    if (await confirm({ title: "Move back to To Do?", body: <p>{name} returns to New. The change is recorded in the referral history.</p>, confirmLabel: "Move to To Do" })) await changeStatus(referral, "New");
  }
  async function chooseStatus(referral: Referral, status: string) {
    if (status === "Closed") {
      const result = await askTransition({ mode: "resolve", name: referralDisplayName(referral) });
      if (result?.mode === "resolve") await changeStatus(referral, result.status, result.reason);
      return;
    }
    await changeStatus(referral, status);
  }
  async function assign(referral: Referral, owner: Member | undefined) {
    setRowPending(referral.id, true); setError("");
    try { await api("/api/staff/referrals/" + referral.id + "/assignment", { method: "PATCH", body: JSON.stringify({ ownerId: owner?.id || null, ownerName: owner?.name || null, etag: referral.etag }) }); await refreshAfterMutation(); setSavedReferral(previous => ({ id: referral.id, revision: (previous?.revision ?? 0) + 1 })); setNotice(owner ? "Staff assignment updated." : "Referral is now unassigned."); if (detailId === referral.id) await loadHistory(referral.id); }
    catch (e) { handleError(e); } finally { setRowPending(referral.id, false); }
  }
  async function loadHistory(referralId: string) {
    historyController.current?.abort();
    const controller = new AbortController();
    historyController.current = controller;
    const request = ++historyRequest.current, requestWorkspace = workspaceRef.current;
    setHistoryError("");
    setHistory(current => { const next = { ...current }; delete next[referralId]; return next; });
    try {
      const [result, contacts] = await Promise.all([
        api<{ history: ReferralHistory[] }>("/api/staff/referrals/" + encodeURIComponent(referralId) + "/history", { signal: controller.signal }),
        api<{ activity: ReferralActivity[] }>("/api/staff/referrals/" + encodeURIComponent(referralId) + "/activity", { signal: controller.signal }),
      ]);
      if (request === historyRequest.current && requestWorkspace === workspaceRef.current && !stopped.current) {
        setHistory(current => ({ ...current, [referralId]: result.history }));
        setActivity(current => ({ ...current, [referralId]: contacts.activity }));
      }
    } catch (e) {
      if (controller.signal.aborted || request !== historyRequest.current || requestWorkspace !== workspaceRef.current) return;
      if (e instanceof ApiError && [401, 403].includes(e.status)) handleError(e);
      else setHistoryError(e instanceof Error ? e.message : "History could not be loaded.");
    }
  }
  function showHistory(referralId: string, trigger: HTMLElement) {
    detailTrigger.current = trigger;
    const bounds = trigger.getBoundingClientRect();
    detailOrigin.current = `${Math.min(90, Math.max(10, 100 * (bounds.top + bounds.height / 2) / window.innerHeight))}%`;
    if (!readIds.has(referralId)) {
      const next = new Set(readIds).add(referralId);
      setReadIds(next);
      try {
        if (readKey) localStorage.setItem(readKey, JSON.stringify([...next]));
      } catch {
        // The current session can still track read referrals when storage is unavailable.
      }
    }
    setDetailId(referralId);
    setTimelineView("all");
    void loadHistory(referralId);
  }
  function clearFilters() {
    setStatusFilter(""); setOwnerFilter("");
    setQuery(""); setPartnerFilter(""); setOfficeFilter(""); setDue(""); setFromDate(""); setToDate(""); setUnresolvedOnly(false); setAttentionOnly(false);
  }
  async function openPatientPreview(card: CardLink) {
    const requestWorkspace = workspaceRef.current;
    setBusy("patient-preview"); setError("");
    try {
      const config = await api<PublicConfig>(`/api/staff/cards/${encodeURIComponent(card.id)}/preview`);
      if (requestWorkspace === workspaceRef.current) setPreview({ workspace: requestWorkspace, config });
    } catch (e) {
      if (requestWorkspace === workspaceRef.current) handleError(e);
    } finally { setBusy(""); }
  }

  async function addPartner(event: FormEvent<HTMLFormElement>) {
    const requestWorkspace = workspaceRef.current;
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); setBusy("partner"); setError("");
    try {
      await api("/api/staff/partners", { method: "POST", body: JSON.stringify({ name: String(data.get("partnerName") || "").trim() }) });
      if (requestWorkspace !== workspaceRef.current || stopped.current) return;
      form.reset(); setNotice("Partner added. Email BridgeWay to link a card to this partner."); await refresh();
    }
    catch (e) { handleError(e); } finally { setBusy(""); }
  }
  async function inviteMember(event: FormEvent<HTMLFormElement>) {
    const requestWorkspace = workspaceRef.current;
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); setBusy("invite"); setError("");
    try {
      const result = await api<{ inviteUrl: string }>("/api/staff/invitations", { method: "POST", body: JSON.stringify({ email: data.get("email"), role: "Staff" }) });
      if (requestWorkspace !== workspaceRef.current || stopped.current) return;
      form.reset(); setNotice("Invite link ready. Share it with the invited email address."); setInviteLink(result.inviteUrl); await refresh();
    }
    catch (e) { handleError(e); } finally { setBusy(""); }
  }
  async function revokeMember(member: Member) {
    if (!await confirm({ title: "Revoke workspace access?", body: <p>{member.email || member.name} will lose access to this workspace immediately. You can invite them again later.</p>, confirmLabel: "Revoke access", destructive: true })) return;
    setBusy("member-" + member.id); setError("");
    try { await api("/api/staff/members/" + encodeURIComponent(member.id), { method: "PATCH", body: JSON.stringify({ active: false, etag: member.etag }) }); setNotice("Member access revoked."); await refresh(); }
    catch (e) { handleError(e); } finally { setBusy(""); }
  }
  async function cancelInvitation(invitation: Invitation) {
    setBusy("invite-" + invitation.id); setError("");
    try { await api("/api/staff/invitations/" + encodeURIComponent(invitation.id), { method: "DELETE", body: JSON.stringify({ etag: invitation.etag }) }); setNotice("Invitation canceled."); await refresh(); }
    catch (e) { handleError(e); } finally { setBusy(""); }
  }
  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!profile) return; const data = new FormData(event.currentTarget); setBusy("profile"); setError("");
    try { await api("/api/staff/business/profile", { method: "PATCH", body: JSON.stringify({ name: data.get("name"), welcomeText: data.get("welcomeText"), phone: data.get("phone"), logoUrl: data.get("logoUrl"), alertEmail: data.get("alertEmail"), acceptReferrals: data.get("acceptReferrals") === "on", etag: profile.etag }) }); setNotice("Business settings saved."); await refresh(); }
    catch (e) { handleError(e); } finally { setBusy(""); }
  }
  async function subscribe() { setBusy("billing"); setError(""); try { const response = await api<{ url: string }>("/api/staff/billing/checkout", { method: "POST", body: JSON.stringify({ plan: checkoutPlan }) }); window.location.assign(response.url); } catch (e) { handleError(e); setBusy(""); } }
  async function manageBilling() { setBusy("billing"); setError(""); try { const response = await api<{ url: string }>("/api/staff/billing/portal", { method: "POST", body: "{}" }); window.location.assign(response.url); } catch (e) { handleError(e); setBusy(""); } }
  async function saveOfficeAlert(event: FormEvent<HTMLFormElement>, office: ReceivingOffice) {
    event.preventDefault();
    const alertEmail = String(new FormData(event.currentTarget).get("alertEmail") ?? "").trim();
    setBusy("office-alert");
    setNotice("");
    try {
      await api("/api/staff/offices/" + encodeURIComponent(office.id) + "/alert-email", {
        method: "PATCH", body: JSON.stringify({ alertEmail, etag: office.etag }),
      });
      await refresh();
      setNotice(alertEmail ? "Office alert email saved." : "This office now uses the workspace alert email.");
    } catch (error) { handleError(error); }
    finally { setBusy(""); }
  }

  async function testAlert() { setBusy("alert"); setNotice(""); try { await api("/api/staff/alerts/test", { method: "POST", body: "{}" }); setNotice("Test alert queued."); } catch (e) { handleError(e); } finally { setBusy(""); } }
  async function signOut() {
    await sharedSignOut();
  }
  const selectedBusiness = businesses.find(b => b.businessId === workspace), isAdmin = selectedBusiness?.role === "Admin";
  const allowedStatuses = statuses;
  useEffect(() => {
    function syncView() {
      let section = window.location.hash.slice(1);
      const sharedViews = ["overview", "inbox"];
      const adminViews = ["network", "settings", "staff-access", "billing"];
      // Analytics was merged into the Overview; old links and bookmarks land there.
      if (["workspace-setup", "office-report", "analytics"].includes(section)) {
        section = "overview";
        window.history.replaceState(window.history.state, "", "#overview");
      }
      const target = section === "referrals" ? "inbox" : ["management", "cards"].includes(section) ? "network" : section;
      setPreview(null);
      setActiveSection(sharedViews.includes(target) || (isAdmin && adminViews.includes(target)) ? target : "inbox");
    }
    function onHashChange() {
      armExit();
      syncView();
    }
    syncView();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [isAdmin, armExit]);
  const enteredSection = useRef("");
  useEffect(() => {
    window.scrollTo(0, 0);
    const previous = enteredSection.current;
    enteredSection.current = shownSection;
    if (!previous || previous === shownSection) return;
    // Feedback belongs to the section where it happened.
    setNotice("");
    const frame = requestAnimationFrame(() => document.querySelector<HTMLElement>(".staff-content h1")?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [shownSection]);
  useEffect(() => {
    if (session === "expired") rememberReturn();
    markSession(session === "loading" ? "checking" : session === "expired" ? "signed-out" : "signed-in");
  }, [session]);
  const closePreview = useCallback(() => setPreview(null), []);
  useHistoryDismiss(Boolean(preview), closePreview);











  const recentReferrals = referrals.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 5);
  const activeReferral = referrals.find(referral => referral.id === detailId);
  const selectedReport = report && (report.month === month || !month) ? report : null;
  const reportStatus = selectedReport ? "ready" as const : refreshing || session === "loading" ? "loading" as const : "unavailable" as const;
  const reportScope = `${workspace}:${selectedReport?.month ?? month}`;
  // Keep the server order while applying the browser's read history.
  const filtered = readView === "All" ? referrals : referrals.filter(referral =>
    readView === "Read" ? readIds.has(referral.id) : !readIds.has(referral.id) || detailId === referral.id
  );
  const hasFilters = Boolean(query.trim() || partnerFilter || officeFilter || statusFilter || ownerFilter || due || fromDate || toDate || unresolvedOnly || attentionOnly);
  const needsAttentionTotal = totals?.needsAttention ?? null;
  // The Overview counts up once its numbers have loaded, and again for each new month.
  const counts = useCountSync(!!selectedReport && totals !== null,
    `${activeSection}:${selectedReport?.month ?? month}`);
  const previousTotal = selectedReport?.previousTotal;
  const referralChange = selectedReport && typeof previousTotal === "number" ? selectedReport.total - previousTotal : null;
  const attentionReferrals = referrals.filter(referral =>
    !["Completed", "Won", "Closed"].includes(referral.status) &&
    (referral.status === "New" || !referral.ownerId || overdueReferral(referral))
  ).sort((a, b) => Number(overdueReferral(b)) - Number(overdueReferral(a)) || Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const staffProviders = <div className="bw-auth-providers"><ProviderButton provider="microsoft" /><GoogleSignIn outlined /></div>;
  if (session === "expired" || session === "denied") return <AuthSlab label={session === "expired" ? "Session ended" : "Access denied"} badge="Staff access" alert pane={{
    title: session === "expired" ? "Please sign in again" : "Access denied",
    description: session === "expired" ? "Your session has ended. Sign in to continue where you left off." : "Your account does not have access to this workspace. Contact its administrator, or sign in with another account.",
    body: staffProviders,
  }} />;
  if (session === "loading") return (
    <SessionLoader badge="Staff access">
      {error && <><p role="alert">{error}</p><button className="secondary" onClick={() => { stopped.current = false; setError(""); void refresh(); }}>Retry</button></>}
    </SessionLoader>
  );
  if (session === "active" && !businesses.length) return <AuthSlab label="Invitation required" badge="Staff access" pane={{
    title: "Invitation required",
    description: "You are signed in, but this account has no workspace yet. Ask your workspace administrator to invite the email you sign in with.",
    body: <><a className="bw-slab-button" href="/sign-in">Try another sign-in</a></>,
  }} />;

  function closeReferralDetails(dialog: HTMLDialogElement | null) {
    if (!dialog?.open) return;
    if (reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.close();
      return;
    }
    if (dialog.classList.contains("is-closing")) return;
    dialog.classList.add("is-closing");
    void Promise.allSettled(dialog.getAnimations().map(animation => animation.finished)).then(() => {
      if (dialog.open) dialog.close();
    });
  }

  /** Clicks on the dimmed page land on the dialog itself, outside its box. */
  function outsidePanel(event: MouseEvent<HTMLDialogElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return event.target === event.currentTarget && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
  }

  async function dismissReferralDetails(dialog: HTMLDialogElement) {
    const unsaved = [...dialog.querySelectorAll<HTMLInputElement>(".follow-up-form input")].some(input => input.value !== input.defaultValue);
    if (unsaved && !await confirm({ title: "Discard your follow-up changes?", body: <p>The next action and due date you entered are not saved.</p>, confirmLabel: "Discard changes", cancelLabel: "Keep editing", destructive: true })) return;
    closeReferralDetails(dialog);
  }

  function renderReferralDetails(r: Referral) {
    const isOverdue = overdueReferral(r);
    const needsFollowup = !["Completed", "Won", "Closed"].includes(r.status) && (r.status === "New" || !r.ownerId || isOverdue);
    const displayName = [r.firstName, r.lastName].filter(Boolean).join(" ") || r.name;
    const nextAction = referralNextAction(r);
    return <dialog aria-labelledby="referral-detail-title" ref={node => { if (node && !node.open) node.showModal(); }}
      onClose={() => {
        setDetailId("");
        detailTrigger.current?.focus({ preventScroll: true });
        detailTrigger.current = null;
      }}
      onCancel={event => { event.preventDefault(); closeReferralDetails(event.currentTarget); }}
      // The press must also start outside, so dragging to select text in the panel does not close it.
      onMouseDown={event => { detailPressedOutside.current = outsidePanel(event); }}
      onClick={event => { if (detailPressedOutside.current && outsidePanel(event)) void dismissReferralDetails(event.currentTarget); }}
      className="card referral-detail-panel" style={{ "--bw-detail-origin": detailOrigin.current } as CSSProperties}>
      <header className="referral-panel-heading">
        <div>
          <h2 id="referral-detail-title">{displayName}</h2>
          <p className="workbench-referral-source">{r.partnerName || "Direct request"} &middot; {cards.find(card => card.id === (r.cardId || r.doctorCode))?.officeName || r.doctorName || "Receiving office"}</p>
        </div>
        <button autoFocus className="secondary" type="button" onClick={event => closeReferralDetails(event.currentTarget.closest("dialog"))}>Close details</button>
      </header>
      <p role="status" className="workbench-save-state" key={savedReferral?.id === r.id ? savedReferral.revision : "pending"}>{pendingRows.has(r.id) ? "Saving…" : savedReferral?.id === r.id ? notice : ""}</p>{error && <p className="error-message" role="alert">{error}</p>}<div className="staff-referral-details"><div className="staff-referral-contact"><a href={"mailto:" + encodeURIComponent(r.email)}>{r.email}</a><a href={"tel:" + r.phone.replace(/[^+\d]/g, "")}>{r.phone}</a><span>Received {new Date(r.createdAt).toLocaleString("en-US", { timeZone: "America/Denver" })} MT</span>{r.serviceType && <span>{r.serviceType}</span>}{r.postalCode && <span>{r.postalCode}</span>}</div><div className="staff-referral-actions">{needsFollowup && <span className="referral-priority">{isOverdue ? "Overdue" : r.status === "New" ? "New request" : "Unassigned"}</span>}<span className="next-action">Next: {nextAction}</span><label htmlFor={`detail-status-${r.id}`}>Status<select id={`detail-status-${r.id}`} value={r.status} disabled={pendingRows.has(r.id)} onChange={e => void chooseStatus(r, e.target.value)}>{!allowedStatuses.some(status => status === r.status) && <option disabled>{r.status}</option>}{allowedStatuses.map(s => <option key={s}>{s}</option>)}</select></label><label htmlFor={`owner-${r.id}`}>Owner<select id={`owner-${r.id}`} value={r.ownerId || ""} disabled={pendingRows.has(r.id)} onChange={e => void assign(r, members.find(m => m.id === e.target.value))}><option value="">Unassigned</option>{r.ownerId && !members.some(m => m.id === r.ownerId) && <option value={r.ownerId}>{r.ownerName || "Former staff member"}</option>}{members.map(m => <option value={m.id} key={m.id}>{m.name}</option>)}</select></label></div></div>
                {r.notes && <p className="notes staff-referral-notes">{r.notes}</p>}
                <section className="bw-referral-outreach" aria-labelledby="referral-outreach-title">
                  <h3 id="referral-outreach-title">Contact</h3>
                  <p><a href={"tel:" + r.phone.replace(/[^+\d]/g, "")}>Call</a> · <a href={"sms:" + r.phone.replace(/[^+\d]/g, "")}>Text</a> · <a href={"mailto:" + encodeURIComponent(r.email)}>Email</a></p>
                  <dl className="bw-referral-outreach-facts">
                    <div><dt>Last outreach</dt><dd>{lastOutreachText(r)}</dd></div>
                    <div><dt>Last reached</dt><dd>{r.lastReachedAt ? new Date(r.lastReachedAt).toLocaleString("en-US", { timeZone: "America/Denver" }) + " MT" : "No successful contact logged"}</dd></div>
                    {r.status === "Closed" && r.closeReason && <div><dt>Closed because</dt><dd>{r.closeReason}</dd></div>}
                  </dl>
                  <div className="billing-actions">
                    <button type="button" className="primary" disabled={pendingRows.has(r.id)} onClick={() => void logContact(r, "outreach")}>Log outreach</button>
                    <button type="button" className="secondary" disabled={pendingRows.has(r.id)} onClick={() => void logContact(r, "note")}>Add note</button>
                    {boardColumnOf(r.status) !== "completed" && <button type="button" className="secondary" disabled={pendingRows.has(r.id)} onClick={() => void resolveReferral(r)}>Complete…</button>}
                  </div>
                </section>
                <div className="referral-history"><FollowUpEditor key={r.id + r.etag} referral={r} onSaved={refresh} />{r.nextActionAt && <p>Follow-up due: {new Date(r.nextActionAt).toLocaleString("en-US", { timeZone: "America/Denver", timeZoneName: "short" })}</p>}{isAdmin && <button className="secondary" disabled={busy === "notify"} onClick={() => void notifyReferral(r.id)}>Queue missing staff notification</button>}
                  <h3>Activity</h3>
                  <div className="staff-inbox-views bw-timeline-tabs" role="group" aria-label="Filter activity">
                    {([["all", "All"], ["contact", "Contact log"], ["history", "History"]] as const).map(([value, label]) =>
                      <button key={value} type="button" className="staff-inbox-text-button" aria-pressed={timelineView === value} onClick={() => setTimelineView(value)}>{timelineView === value && <DashboardIndicator group="staff-timeline-view" />}<span>{label}</span></button>)}
                  </div>
                  {historyError ? <div role="alert"><p>{historyError}</p><button className="secondary" onClick={() => void loadHistory(r.id)}>Retry history</button></div>
                    : !history[r.id] ? <p role="status">Loading activity…</p>
                    : (() => {
                      const entries = [
                        ...(timelineView === "history" ? [] : (activity[r.id] ?? []).map(item => ({ key: item.id, at: item.occurredAt, contact: true, title: contactKindLabels[item.kind] + (item.outcome ? " · " + contactOutcomeLabels[item.outcome] : ""), body: item.body, actor: item.actor }))),
                        ...(timelineView === "contact" ? [] : history[r.id].map((item, index) => ({ key: "h" + index, at: item.changedAt, contact: false, title: item.kind === "assignment" ? item.unassigned ? "Unassigned" : item.ownerName ? `Assigned to ${item.ownerName}` : "Staff assignment changed" : `Status: ${item.status}`, body: item.reason, actor: item.actor }))),
                      ].sort((a, b) => b.at.localeCompare(a.at));
                      return entries.length ? <ol className="bw-timeline">{entries.map(entry => <li key={entry.key} className={entry.contact ? "is-contact" : undefined}>
                        <strong>{entry.title}</strong>{entry.body && <p>{entry.body}</p>}
                        <small><time dateTime={entry.at}>{new Date(entry.at).toLocaleString("en-US", { timeZone: "America/Denver" })} MT</time> · {entry.actor}</small>
                      </li>)}</ol> : <p>{timelineView === "contact" ? "No contact logged yet." : "No referral activity yet."}</p>;
                    })()}
                </div>
              </dialog>;
  }

  const workspaceName = selectedBusiness?.name || "Workspace";
  const workspaceAccount = <AccountMenu account={account} area="staff" platformAdmin={platformAdmin}
    role={selectedBusiness?.role} workspaces={businesses} currentWorkspace={workspace}
    onSwitchWorkspace={selectWorkspace} actions={isAdmin ? [{ label: "Team", onSelect: () => {
      window.location.hash = "staff-access";
      setSidebarOpen(false);
    } }] : []} />;
  const sectionName = ({ overview: "Overview", inbox: "Referrals", network: "Network", billing: "Billing", settings: "Settings", "staff-access": "Team" } as Record<string, string>)[activeSection];
  const previousMonth = selectedReport ? selectedReport.trend?.filter(entry => entry.month < selectedReport.month).at(-1) : undefined;
  const monthText = (value: string) => new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value + "-15T12:00:00Z"));
  const comparison = (change: number | null) => change !== null && previousMonth ? <MetricChange change={change} label={`vs ${monthText(previousMonth.month)}`} /> : undefined;
  const monthTrend = selectedReport?.trend?.filter(entry => entry.month <= selectedReport.month).slice(-6);
  const setupSteps = [
    { title: "Connect your network", description: "Review the referring partners who send requests to your team.", href: "#network", action: "Open network", complete: partners.length > 0 },
    { title: "Assign NFC referral cards", description: "See which cards are connected to your receiving offices.", href: "#network", action: "View cards", complete: cards.length > 0 },
    { title: "Review incoming referrals", description: "Open a referral, assign an owner, and agree on a next step.", href: "#inbox", action: "Open referrals", complete: referrals.length > 0 },
  ];
  const dockSections = [
    ["inbox", "inbox", "Referrals", "Inbox"], ["overview", "overview", "Overview", "Overview"],
    ...(isAdmin ? [["network", "management", "Network", "Network"]] as const : []),
  ] as const;
  const selectedSetupStep = setupSteps[Math.min(setupStep, setupSteps.length - 1)];
  const completedSetupSteps = setupSteps.filter(step => step.complete).length;
  const referralRow = (referral: Referral, badge: string, overdue = false) =>
    <button className="workbench-referral" type="button" aria-haspopup="dialog" onClick={event => showHistory(referral.id, event.currentTarget)}>
      <span><strong>{referral.name}</strong><small>{referral.partnerName || "Direct request"}{referral.serviceType && ` · ${referral.serviceType}`}</small></span>
      <span className={overdue ? "staff-badge is-overdue" : "staff-badge"} data-referral-status={!overdue && badge === referral.status ? referral.status : undefined}>{badge}</span>
    </button>;

  return <main className={`staff-shell phase-one workspace-v3${sidebarCollapsed ? " v3-rail-collapsed" : ""}`} id="main-content" aria-busy={refreshing}>
    {walkthrough.dialog}
    <button className={`staff-sidebar-scrim${sidebarOpen ? " is-visible" : ""}`} aria-label="Dismiss navigation overlay" tabIndex={sidebarOpen ? 0 : -1} onClick={() => { setSidebarOpen(false); sidebarTrigger.current?.focus(); }} />
    <aside ref={sidebar} id="staff-workspace-navigation" className={`staff-sidebar${sidebarOpen ? " is-open" : ""}`} aria-label="Staff workspace navigation">
      <div className="v3-workspace-brand">
        <a className="staff-sidebar-brand" href="/" aria-label="BridgeWayRefer home">
          <WorkspaceLogo url={profile?.logoUrl} name={workspaceName} />
        </a>
        <button className="v3-rail-toggle" type="button" aria-label="Toggle workspace sidebar"
          aria-controls="staff-workspace-navigation" aria-expanded={!sidebarCollapsed}
          onClick={() => setSidebarCollapsed(value => !value)}>{sidebarCollapsed ? "›" : "‹"}</button>
      </div>
      <button className="staff-sheet-close" type="button" onClick={() => {
        setSidebarOpen(false);
        sidebarTrigger.current?.focus();
      }}>Close workspace menu</button>
      <nav className="staff-sidebar-nav" aria-label="Workspace sections">
        <div className="staff-nav-group" role="group" aria-label="Workspace">
          <p className="staff-nav-group-title" aria-hidden="true">Workspace</p>
          {([
            ["inbox", "inbox", "Referrals", "Referral inbox"],
            ["overview", "overview", "Overview", "Overview"],
            ...(isAdmin ? [["network", "management", "Network", "Referral network"]] : []),
            ...(isAdmin ? [["billing", "billing", "Billing", "Billing"]] : []),
            ...(isAdmin ? [["settings", "settings", "Settings", "Settings"]] : []),
          ] as const).map(([section, icon, label, accessible]) => (
            <a key={section} href={`#${section}`} className={activeSection === section ? "is-active" : undefined}
              aria-current={activeSection === section ? "location" : undefined} aria-label={accessible} title={label} data-dock-link={["overview", "inbox", "network"].includes(section) || undefined}
              onClick={() => setSidebarOpen(false)}>
              {activeSection === section && <DashboardIndicator group="staff-rail" />}
              <NavIcon name={icon} /><span className="staff-nav-label">{label}</span>
            </a>
          ))}
        </div>
        <div className="staff-nav-group v3-workspace-extra" role="group" aria-label="Workspace access">
          <a href={`/how-it-works#${walkthroughVideo.anchor}`} aria-haspopup="dialog" title="Watch walkthrough" onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault(); setSidebarOpen(false); walkthrough.open();
          }}><NavIcon name="video" /><span className="staff-nav-label">Watch walkthrough</span></a>
          {isAdmin && <a href="#staff-access" className={activeSection === "staff-access" ? "is-active" : undefined}
            aria-current={activeSection === "staff-access" ? "location" : undefined} aria-label="Team" title="Team"
            onClick={() => setSidebarOpen(false)}>{activeSection === "staff-access" && <DashboardIndicator group="staff-rail" />}<NavIcon name="access" /><span className="staff-nav-label">Team</span></a>}
          {platformAdmin && <a href="/admin" className="staff-sidebar-admin-link" aria-label="Platform admin" title="Platform admin"
            onClick={() => setSidebarOpen(false)}><NavIcon name="admin" /><span className="staff-nav-label">Platform administration</span></a>}
        </div>
      </nav>
      {mobileNavigation && <div className="v3-drawer-account">{workspaceAccount}</div>}
      <button className="staff-sidebar-signout" type="button" aria-label="Sign out" title="Sign out"
        onClick={() => void signOut()}><NavIcon name="signout" /><span className="staff-nav-label">Sign out</span></button>
    </aside>
    <nav className="staff-mobile-tabs" aria-label="Primary staff sections">
      {dockSections.map(([section, icon, label, accessible]) => <a key={section} href={`#${section}`} aria-label={accessible}
        aria-current={activeSection === section ? "location" : undefined} onClick={() => setSidebarOpen(false)}>
        {activeSection === section && <DashboardIndicator group="staff-mobile-nav" />}
        <NavIcon name={icon} /><span>{label}</span>
      </a>)}
      <button type="button" aria-controls="staff-workspace-navigation" aria-expanded={sidebarOpen}
        aria-current={dockSections.some(([section]) => section === activeSection) ? undefined : "location"}
        onClick={event => { sidebarTrigger.current = event.currentTarget; setSidebarOpen(value => !value); }}>
        {!dockSections.some(([section]) => section === activeSection) && <DashboardIndicator group="staff-mobile-nav" />}
        <NavIcon name="more" /><span>More</span>
      </button>
    </nav>
    <div className="staff-main-column">
      <header className="staff-topbar">
        <a href="/" className="v3-mobile-brand" aria-label="BridgeWayRefer home"><WorkspaceLogo url={profile?.logoUrl} name={workspaceName} decorative /></a>
        <div className="v3-workspace-crumb"><b>{workspaceName}</b> / {sectionName}</div>
        <label className="staff-workspace-label" htmlFor="workspace-select"><span className="sr-only">Workspace</span>
          <select id="workspace-select" value={workspace} onChange={e => selectWorkspace(e.target.value)}>
            <option value="">Choose a workspace</option>
            {businesses.map(b => <option value={b.businessId} key={b.businessId}>{b.name}</option>)}
          </select>
        </label>
        {!mobileNavigation && <div className="staff-topbar-user">{workspaceAccount}</div>}
      </header>
      <div className="staff-content" key={workspace} data-leaving={sectionLeaving || undefined}>
    {sandboxMode && <p className="notice"><strong>Sandbox workspace</strong> - Stripe payments are simulated. No real money is collected.</p>}
    <p className="error-message" role="alert">{error}</p><p className="hint" role="status">{notice}</p>
    {!workspace ? <section className="workspace-empty">Choose a workspace to see its referrals.</section> : selectedBusiness?.signupPending ?
      <section className="card access-form">
        <h2>Finish setting up your subscription</h2>
        <p>{billing?.plan === "managed-calling" ? "Managed Calling subscription." : "Referral Workspace is priced per receiving office."} Your dashboard opens once payment is confirmed.</p>
        <div className="billing-actions">
          {isAdmin && <button className="primary" disabled={!billing?.configured || busy === "billing"} onClick={() => void subscribe()}>Continue to checkout</button>}
          <button className="secondary" disabled={refreshing} onClick={() => void refresh()}>Check payment status</button>
        </div>
      </section> : <>
      {profile && !profile.accepting && <p className="notice">{profile.suspended ? "This workspace is paused by BridgeWay. Referral links show a closed form until it is reactivated." : !profile.acceptReferrals ? "Referral intake is turned off in the business profile in Settings." : "Referral intake opens once the subscription is active. Use Subscribe in the Billing section."}</p>}
      {(shownSection === "inbox" || shownSection === "overview") && !inDemo() && walkthrough.card}
      {shownSection === "inbox" && <section className="inbox-section" id="inbox" aria-labelledby="inbox-title">
        <WorkspaceHeading title="Referrals" id="inbox-title" description="Review, assign and follow up on referrals." />
        <div className="v3-screen-panel v3-referral-panel">
        <div className="staff-inbox-controls">
          <label className="staff-inbox-search" htmlFor="inbox-search">
            <span className="sr-only">Search</span>
            <input id="inbox-search" type="search" value={query} onChange={e => setQuery(e.target.value)}
              maxLength={120} placeholder="Search referrals" />
          </label>
          <select aria-label="Filter by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}
          </select>
          <select aria-label="Filter by assignee" value={ownerFilter} onChange={event => setOwnerFilter(event.target.value)}>
            <option value="">All assignees</option><option value="unassigned">Unassigned</option>
            {members.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
            {ownerFilter && ownerFilter !== "unassigned" && !members.some(member => member.id === ownerFilter) && <option value={ownerFilter}>Former staff member</option>}
          </select>
          {offices.length > 0 && <select aria-label="Filter by receiving office" value={officeFilter} onChange={event => setOfficeFilter(event.target.value)}>
            <option value="">All receiving offices</option>
            {offices.map(office => <option key={office.id} value={office.id}>{office.name}{office.active ? "" : " (inactive)"}</option>)}
          </select>}
        </div>
        <div className="v3-inbox-secondary">
          <div className="staff-inbox-views bw-view-toggle" role="group" aria-label="Referral view">
            {([["board", "Board"], ["list", "List"]] as const).map(([value, label]) =>
              <button key={value} type="button" className="staff-inbox-text-button" aria-pressed={inboxView === value} onClick={() => chooseInboxView(value)}>{inboxView === value && <DashboardIndicator group="staff-inbox-layout" />}<span>{label}</span></button>)}
          </div>
        {inboxView === "list" && <div className="staff-inbox-views" role="group" aria-label="Filter by read status">
          {(["All", "Unread", "Read"] as const).map(view => (
            <button key={view} type="button" className="staff-inbox-text-button" aria-pressed={readView === view}
              aria-controls="referrals" onClick={() => setReadView(view)}>{readView === view && <DashboardIndicator group="staff-read-view" />}<span>{view}</span></button>
          ))}
        </div>}
          <button className="secondary v3-inbox-refresh" type="button" onClick={() => void refresh()} disabled={refreshing}>
            {refreshing ? "Refreshing…" : "Refresh inbox"}
          </button>
        </div>
          <details className="staff-inbox-filters">
            <summary aria-label="Filters">Partner, date and follow-up filters</summary>
            <p className="v3-filter-order">{due ? "Earliest deadline first." : "Newest first."}</p>
            <div className="followup-toolbar">
              <label htmlFor="due-filter">Follow-up (Mountain Time)
                <select id="due-filter" value={due} onChange={e => setDue(e.target.value)}>
                  <option value="">Any deadline</option><option value="overdue">Overdue</option>
                  <option value="today">Due today</option><option value="upcoming">Upcoming</option>
                </select>
              </label>
              <label htmlFor="partner-filter">Partner
                <select id="partner-filter" value={partnerFilter} onChange={e => setPartnerFilter(e.target.value)}>
                  <option value="">All partners</option>
                  {partners.map(partner => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
                </select>
              </label>
              <label htmlFor="received-from">Received from (Mountain Time)<input id="received-from" type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} /></label>
              <label htmlFor="received-to">Received to (Mountain Time)<input id="received-to" type="date" value={toDate} onChange={e => setToDate(e.target.value)} /></label>
              <label className="v3-filter-control v3-filter-checkbox">
                <input className="v3-filter-input" type="checkbox" checked={unresolvedOnly} onChange={e => setUnresolvedOnly(e.target.checked)} />
                <span className="v3-filter-checkbox-visual" aria-hidden="true">
                  <AnimatePresence initial={false}>
                    {unresolvedOnly && <motion.svg
                      key="checked"
                      viewBox="0 0 16 16"
                      initial={reducedMotion ? false : { opacity: 0, scale: .75 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={reducedMotion ? undefined : { opacity: 0, scale: .75 }}
                    >
                      <motion.path
                        d="m3 8 3.2 3.2L13 4.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={reducedMotion ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                      />
                    </motion.svg>}
                  </AnimatePresence>
                </span>
                <span>Unresolved only</span>
              </label>
              <label className="v3-filter-control v3-filter-switch">
                <span>Needs attention only</span>
                <input
                  className="v3-filter-input"
                  type="checkbox"
                  role="switch"
                  checked={attentionOnly}
                  onChange={e => setAttentionOnly(e.target.checked)}
                />
                <span className="v3-switch-visual" aria-hidden="true">
                  <motion.span
                    animate={{ x: attentionOnly ? 17 : 0 }}
                    transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 32 }}
                  />
                </span>
              </label>
            </div>
            </details>
          {hasFilters && <button type="button" className="secondary v3-clear-filters" onClick={clearFilters}>Clear filters</button>}
        <div className="referrals staff-referrals" id="referrals" aria-busy={refreshing}>
          {!(inboxView === "board" ? referrals : filtered).length && !error && <p className="empty" role="status">{
            refreshing ? "Loading referrals…" :
            nextCursor ? "No matching referrals on the loaded pages." :
            hasFilters ? "No referrals match these filters." :
            readView === "Unread" ? "You're caught up. No unread referrals." :
            readView === "Read" ? "No read referrals yet." : "No incoming referrals yet."
          }</p>}
          {inboxView === "board" && referrals.length > 0 && <ReferralBoard referrals={referrals} pending={pendingRows}
            onOpen={(referral, trigger) => showHistory(referral.id, trigger)} onMove={moveOnBoard}
            onViewAll={() => { chooseInboxView("list"); setStatusFilter(""); }}
            emptyText={hasFilters ? "No referrals match these filters." : "No new referrals."} />}
          {inboxView === "list" && !!filtered.length && <div className="staff-referral-table-wrap"><table className="staff-referral-table"><thead><tr><th scope="col">Referral</th><th scope="col">Referring partner</th><th scope="col">Receiving location</th><th scope="col">Status</th><th scope="col">Assigned staff</th><th scope="col">Received</th><th scope="col">Next action</th></tr></thead><tbody>{filtered.map(r => {
            const isOverdue = overdueReferral(r);
            const needsFollowup = !["Completed", "Won", "Closed"].includes(r.status) && (r.status === "New" || !r.ownerId || isOverdue);
            const nextAction = referralNextAction(r);
            const displayName = r.firstName || r.lastName ? [r.firstName, r.lastName].filter(Boolean).join(" ") : r.name;
            const receivingLocation = offices.find(office => office.id === r.officeId)?.name || cards.find(card => card.id === (r.cardId || r.doctorCode))?.officeName || r.doctorName || "Direct request";
            return <tr key={r.id} className="staff-referral-primary-row">
              <th scope="row"><h3 className="staff-referral-name"><button className="staff-inline-detail-toggle" aria-label={`${displayName}, contact & history`} aria-expanded={detailId === r.id} onClick={event => showHistory(r.id, event.currentTarget)}>{displayName}</button></h3>
              {!readIds.has(r.id) && <span className="staff-inbox-unread">Unread</span>}{needsFollowup && <span className={`staff-badge${isOverdue ? " is-overdue" : ""}`}>{isOverdue ? "Overdue" : r.status === "New" ? "New" : "Unassigned"}</span>}</th><td data-label="Partner">{r.partnerName || "Direct request"}</td><td data-label="Location">{receivingLocation}</td><td data-label="Status"><label className="sr-only" htmlFor={`status-${r.id}`}>Status for {displayName}</label><select id={`status-${r.id}`} className="staff-referral-status" value={r.status} disabled={pendingRows.has(r.id)} onChange={e => void chooseStatus(r, e.target.value)}>{!allowedStatuses.some(status => status === r.status) && <option disabled>{r.status}</option>}{allowedStatuses.map(s => <option key={s}>{s}</option>)}</select></td><td data-label="Assigned staff"><label className="sr-only" htmlFor={`queue-owner-${r.id}`}>Assigned staff for {displayName}</label><select id={`queue-owner-${r.id}`} value={r.ownerId || ""} disabled={pendingRows.has(r.id)} onChange={e => void assign(r, members.find(m => m.id === e.target.value))}><option value="">Unassigned</option>{r.ownerId && !members.some(m => m.id === r.ownerId) && <option value={r.ownerId}>{r.ownerName || "Former staff member"}</option>}{members.map(m => <option value={m.id} key={m.id}>{m.name}</option>)}</select></td><td data-label="Received"><time dateTime={r.createdAt}>{new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Denver" })}</time></td><td data-label="Next action"><div>{savedReferral?.id === r.id && <span key={savedReferral.revision} className="bw-referral-saved" aria-hidden="true" />}{nextAction}{r.nextActionAt && <small className="staff-referral-meta"><time dateTime={r.nextActionAt}>{new Date(r.nextActionAt).toLocaleString("en-US", { timeZone: "America/Denver", timeZoneName: "short" })}</time></small>}</div></td>
            </tr>;
          })}</tbody></table></div>}
        </div>        {nextCursor && <div className="pagination"><button className="secondary" disabled={refreshing || busy === "more"} onClick={() => void loadMore()}>{busy === "more" ? "Loading…" : "Load more referrals"}</button></div>}
        </div>
      </section>}
      {activeReferral && renderReferralDetails(activeReferral)}
      {preview?.workspace === workspace && <dialog className="admin-patient-preview" aria-label="Patient form preview"
        ref={node => { if (node && !node.open) node.showModal(); }} onClose={() => setPreview(null)}>
        <form method="dialog" className="admin-preview-bar"><strong>Preview. Submissions are disabled.</strong><button className="secondary" autoFocus>Close preview</button></form>
        <PatientForm config={preview.config} preview />
      </dialog>}
      {confirmDialog}
      {transitionDialog}
      {shownSection === "overview" && <CountSync value={counts}><WorkspaceOverview report={selectedReport} availableMonths={report?.availableMonths}
        month={month} onMonth={selectMonth} compact={mobileNavigation} refreshing={refreshing} onRefresh={() => void refresh()}
        metrics={<>
          <DashboardMetric label="Submissions" tone="sage" icon={Inbox} value={selectedReport?.total} status={reportStatus} scope={reportScope} trend={monthTrend?.map(entry => entry.total)} primary>{comparison(referralChange)}</DashboardMetric>
          <DashboardMetric label="Referral link opens" tone="blue" icon={Radio} value={selectedReport?.linkOpens} status={reportStatus} scope={reportScope} trend={monthTrend?.map(entry => entry.opens)}>
            {selectedReport && previousMonth && comparison(selectedReport.linkOpens - previousMonth.opens)}
          </DashboardMetric>
          <DashboardMetric label="Completed referrals" tone="lavender" icon={Check} value={selectedReport?.outcomes} status={reportStatus} scope={reportScope} trend={monthTrend?.map(entry => entry.outcomes)}>
            {selectedReport && previousMonth && comparison(selectedReport.outcomes - previousMonth.outcomes)}
          </DashboardMetric>
          <DashboardMetric label="Needs attention" tone="amber" icon={Clock3} value={needsAttentionTotal} scope={workspace}
            status={totals ? "ready" : refreshing ? "loading" : "unavailable"}>
            <a className="bw-metric-link" href="#inbox" onClick={() => { clearFilters(); setAttentionOnly(true); }}>View referral queue</a>
            {totals?.byStatus.New !== undefined && <span>{totals.byStatus.New.toLocaleString()} new</span>}
          </DashboardMetric>
        </>}
        queues={<section className="v3-overview-queues" aria-label="Follow-up"><div className="workbench-queues">
          <section className="card staff-attention workbench-attention" aria-labelledby="staff-attention-title">
            <header><h2 id="staff-attention-title">Needs attention</h2>
              <a href="#inbox" onClick={() => { clearFilters(); setAttentionOnly(true); }}>Review queue →</a>
            </header>
            <ul>{attentionReferrals.slice(0, 5).map(referral => <li key={referral.id}>{referralRow(referral,
              overdueReferral(referral) ? "Overdue" : referral.status === "New" ? "New" : "Unassigned", overdueReferral(referral))}</li>)}</ul>
            {!attentionReferrals.length && <p className="muted">You’re all caught up. No referrals need follow-up right now.</p>}
          </section>
          {isAdmin ? <section className="card bw-workspace-nfc" aria-labelledby="workspace-nfc-title">
          <div className="bw-nfc-card-art" aria-hidden="true">
            <Radio size={18} />
            <img src="/brand-mark-white.png" alt="" width={36} height={36} />
            <span>BridgeWayRefer</span>
          </div>
          <div>
            <h2 id="workspace-nfc-title">Your NFC cards</h2>
            <p>View card assignments, copy referral links, and preview the patient form.</p>
            <a href="#network">View NFC cards <span aria-hidden="true">→</span></a>
          </div>
        </section> : <section className="card workbench-recent" aria-labelledby="staff-recent-title">
            <header><h2 id="staff-recent-title">Recent referrals</h2><a href="#inbox" onClick={clearFilters}>Open inbox →</a></header>
            <ul>{recentReferrals.map(referral => <li key={referral.id}>{referralRow(referral, referral.status)}</li>)}</ul>
            {!recentReferrals.length && <p className="muted" role="status">No recent referrals.</p>}
          </section>}
        </div></section>}
        setup={isAdmin && completedSetupSteps < setupSteps.length && <section className="v3-onboarding-stepper" aria-labelledby="workspace-setup-title">
        <div className="v3-onboarding-heading">
          <div>
            <p className="v3-onboarding-eyebrow">A GOOD START</p>
            <h2 id="workspace-setup-title">Set up your referral network</h2>
          </div>
          <span role="status">{completedSetupSteps} of {setupSteps.length} ready</span>
        </div>
        <div
          className="v3-onboarding-progress"
          role="progressbar"
          aria-label="Workspace setup"
          aria-valuemin={0}
          aria-valuemax={setupSteps.length}
          aria-valuenow={completedSetupSteps}
          aria-valuetext={`${completedSetupSteps} of ${setupSteps.length} steps ready`}
        >
          {setupSteps.map((step, index) => (
            <span key={step.title} className={step.complete ? "is-complete" : ""} aria-hidden="true">
              {index === setupStep && <motion.span
                layoutId={reducedMotion ? undefined : "workspace-setup-indicator"}
                transition={reducedMotion ? motionPreset.instant : motionPreset.snappy}
              />}
            </span>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={selectedSetupStep.title}
            className="v3-onboarding-step"
            initial={reducedMotion ? false : { opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -5 }}
            transition={{ duration: reducedMotion ? 0 : .18 }}
          >
            <span className="v3-onboarding-number">{String(setupStep + 1).padStart(2, "0")}</span>
            <div className="v3-onboarding-copy">
              <p>Step {setupStep + 1} of {setupSteps.length}</p>
              <h3>{selectedSetupStep.title}</h3>
              <span>{selectedSetupStep.description}</span>
            </div>
            <a href={selectedSetupStep.href}>{selectedSetupStep.action}</a>
          </motion.div>
        </AnimatePresence>
        <div className="v3-onboarding-actions">
          <button type="button" className="secondary" disabled={setupStep === 0} onClick={() => setSetupStep(step => Math.max(step - 1, 0))}>Back</button>
          <button type="button" className="secondary" disabled={setupStep === setupSteps.length - 1} onClick={() => setSetupStep(step => Math.min(step + 1, setupSteps.length - 1))}>Next step</button>
        </div>
      </section>} /></CountSync>}
      {shownSection === "network" && <section className="doctors" aria-labelledby="network-title">
        <WorkspaceHeading title="Network" id="network-title" description="View referring partners and NFC cards." />
        <div className="v3-screen-pair v3-network-grid">
          <section className="v3-screen-panel" aria-labelledby="network-partners">
            <h2 id="network-partners">Referring partners</h2>
            {partners.length ? <ul className="v3-directory-list">{partners.map(partner => <li key={partner.id}><b>{partner.name}</b><span className="v3-status-pill">{partner.active ? "Active" : "Inactive"}</span></li>)}</ul>
              : <p className="staff-chart-empty">{refreshing ? "Loading referring partners…" : "No referring partners yet. Partners are the offices or people who hand out your cards."}</p>}
            {isAdmin && <form className="inline v3-add-partner" onSubmit={addPartner}><label htmlFor="partner-name">Add a referring partner<input id="partner-name" name="partnerName" minLength={2} maxLength={120} required placeholder="For example: Smile Dental, Dr. Lee" /></label><button className="secondary" disabled={busy === "partner"}>{busy === "partner" ? "Adding…" : "Add partner"}</button></form>}
          </section>
          <section className="v3-screen-panel" aria-labelledby="network-offices">
            <h2 id="network-offices">Receiving offices</h2>
            {offices.length ? <ul className="v3-directory-list">{offices.map(office => <li key={office.id}>
              <b>{office.name}</b><span className="v3-status-pill">{office.active ? "Active" : "Paused"}</span>
              {isAdmin && office.etag && <form key={office.etag} className="inline" onSubmit={event => void saveOfficeAlert(event, office)}>
                <label>Alert email for {office.name}<input type="email" name="alertEmail" defaultValue={office.alertEmail ?? ""} placeholder="Uses workspace email if blank" maxLength={254} /></label>
                <button className="secondary" disabled={busy === "office-alert"}>Save alert email</button>
              </form>}
            </li>)}</ul> : <p className="staff-chart-empty">{refreshing ? "Loading receiving offices…" : "No receiving offices yet. Add the location that should receive new referrals."}</p>}
          </section>
          <section className="v3-screen-panel" aria-labelledby="network-cards">
            <h2 id="network-cards">NFC cards</h2>
            <p>Each card sends referrals to one office and credits one partner. To reassign a card or order more, email <a href="mailto:support@bridgewayrefer.com">support@bridgewayrefer.com</a>.</p>
        {cards.length ? <div className="partner-card-list">{cards.map(card => {
          return <article className="card-row" key={card.id}>
            <div><strong>{card.partnerName ? `${card.partnerName}’s card` : "Unassigned card"}</strong><small>Sends referrals to {card.officeName || "your office"}</small><small className="v3-card-code">Card code {card.id.slice(0, 8)}…</small><span className="v3-status-pill">{card.active ? "Active" : "Inactive"}</span><small className="v3-card-address">{card.url}</small></div>
            <div className="card-row-actions">
              <CopyButton value={card.url} label="Copy link" copiedName="Referral link copied" />
              {card.active ? <button className="secondary" disabled={busy === "patient-preview"} onClick={() => void openPatientPreview(card)}>Preview referral form</button> : <small>Form preview is available for active cards.</small>}
            </div>
          </article>;
        })}</div> : <p className="staff-chart-empty">{refreshing ? "Loading NFC cards…" : "No cards yet. BridgeWay sets up your first cards during onboarding; email support@bridgewayrefer.com to order."}</p>}
          </section>
        </div>
      </section>}

        {shownSection === "settings" && isAdmin && <section aria-labelledby="settings-title">
          <WorkspaceHeading title="Settings" id="settings-title" description="Workspace profile and notifications." />
          <div className="v3-screen-pair">
            <section className="v3-screen-panel"><h2>Business profile</h2>
            {profile?.referralFormUrl && <div className="billing-actions">
              <a href={profile.referralFormUrl} target="_blank" rel="noreferrer">Open referral form</a>
              <CopyButton value={profile.referralFormUrl} label="Copy referral form link" />
            </div>}
            {profile ? <form className="form-grid v3-profile-form" onSubmit={saveProfile}><fieldset><legend>Business identity</legend><label htmlFor="profile-name">Business name<input id="profile-name" name="name" maxLength={120} defaultValue={profile.name} required/></label><label htmlFor="profile-phone">Business phone<input id="profile-phone" name="phone" maxLength={40} defaultValue={profile.phone}/></label><label htmlFor="profile-logo">Logo URL<input id="profile-logo" name="logoUrl" maxLength={500} defaultValue={profile.logoUrl} placeholder="https://…"/></label></fieldset><fieldset><legend>Referral intake</legend><label className="span-two" htmlFor="profile-welcome">Form welcome<input id="profile-welcome" name="welcomeText" maxLength={500} defaultValue={profile.welcomeText}/></label><label className="check span-two bw-intake-switch"><input className="sr-only" type="checkbox" role="switch" name="acceptReferrals" defaultChecked={profile.acceptReferrals}/><span aria-hidden="true" className="bw-switch-track" /><span>Accept referral requests from our cards.</span></label></fieldset><fieldset><legend>Notifications</legend><label className="span-two" htmlFor="profile-alert">New-referral alert email<input id="profile-alert" name="alertEmail" type="email" maxLength={254} defaultValue={profile.alertEmail} placeholder="frontdesk@yourbusiness.com"/></label></fieldset><button className="primary span-two" disabled={busy === "profile"}>Save business profile</button></form> : <p className="staff-chart-empty" role="status">{refreshing ? "Loading the business profile…" : "The business profile is unavailable."}</p>}
            </section>
            <div className="v3-settings-side">
              <section className="v3-screen-panel"><h2>Reporting timezone</h2><p>America/Denver</p><small>Monthly reports use Mountain Time.</small></section>
              <section className="v3-screen-panel email-settings"><h2>Email alerts</h2><p role="status">{alerts ? alerts.enabled ? `Workspace fallback is ${alerts.recipient}. ${alerts.waiting} waiting, ${alerts.retrying} retrying.` : alerts.recipient ? `Alerts for ${alerts.recipient} are paused until email delivery is configured. ${alerts.waiting} waiting.` : "Set an office alert email under Network or a fallback email in the business profile." : "Checking email settings…"}</p>{isAdmin && <button className="secondary" disabled={!alerts?.enabled || busy === "alert"} onClick={() => void testAlert()}>Send test alert ↗</button>}{alerts && alerts.smtpConfigured === false && <p className="notice">Email delivery is unavailable. Contact BridgeWay to complete delivery setup.</p>}{!!alerts?.failed && <div className="alert-failure" role="status"><p>{alerts.failed} alerts failed after repeated delivery attempts.</p>{isAdmin && alerts.failures?.map(alert => <p key={alert.id}>{alert.attempts} attempts <button className="secondary" disabled={busy === "retry"} onClick={() => void retryAlert(alert.id)}>Retry failed alert</button></p>)}</div>}{!!alerts?.stalled && <p role="status">{alerts.stalled} alerts are waiting for recovery after an interrupted attempt.</p>}<p className="hint">Alerts contain a dashboard link. Referral details stay in the dashboard. Email server acceptance does not confirm inbox delivery.</p></section>
            </div>
          </div>
        </section>}
        {shownSection === "staff-access" && isAdmin && <section id="staff-access" aria-labelledby="team-title">
          <WorkspaceHeading title="Team" id="team-title" description="Invite staff and manage who can open this workspace." />
          <section className="card v3-screen-panel"><p className="eyebrow">INVITE-ONLY ACCESS</p><h2>Office staff access</h2><form className="inline" onSubmit={inviteMember}><label htmlFor="invite-email">Invite email<input id="invite-email" name="email" type="email" maxLength={254} required placeholder="teammate@business.com"/></label><button className="secondary" disabled={busy === "invite"}>Create invite</button></form>{inviteLink && <p className="invite-link v3-invite-link"><span>Invite URL</span><a href={inviteLink}>{inviteLink}</a><CopyButton value={inviteLink} name="Copy invite link" copiedName="Invite link copied" /></p>}<div className="partner-card-list">{members.map(m => <div className="card-row" key={m.id}><div><strong>{m.name}</strong><small>{m.email} · {m.role}</small></div>{m.role === "Staff" && <button className="secondary" disabled={busy === "member-" + m.id} onClick={() => void revokeMember(m)}>Revoke access</button>}</div>)}{invitations.filter(i => i.state === "Pending").map(i => <div className="card-row" key={i.id}><div><strong>{i.email}</strong><small>Invite pending · {i.role} · expires {new Date(i.expiresAt).toLocaleDateString()}</small></div><button className="secondary" disabled={busy === "invite-" + i.id} onClick={() => void cancelInvitation(i)}>Cancel invite</button></div>)}</div></section>
        </section>}
        {shownSection === "billing" && isAdmin && <section id="billing" aria-labelledby="billing-title">
          <WorkspaceHeading title="Billing" id="billing-title" description="Subscription and invoice history." />
          <div className="v3-screen-pair">
          <section className="v3-screen-panel"><h2>Workspace plan</h2><p>{billing?.billingExempt ? "Covered by BridgeWay" : billing?.status === "active" ? "Active monthly subscription" : billing?.plan === "managed-calling" ? "Managed Calling" : "Referral Workspace"}</p><div className="billing-price">
            <strong>{billing?.monthlyRecurringUsd != null ? billing.monthlyRecurringUsd.toLocaleString("en-US", { style: "currency", currency: "USD" }) : <><span aria-hidden="true">—</span><span className="sr-only">Unavailable</span></>}</strong>
            <span>{billing?.monthlyRecurringUsd != null ? "Recurring subscription amount per month" : "Recurring amount unavailable"}</span>
            {billing?.billedLocations != null && billing.unitAmountUsd != null && <small>{billing.billedLocations} {billing.billedLocations === 1 ? "office" : "offices"} × {billing.unitAmountUsd.toLocaleString("en-US", { style: "currency", currency: "USD" })} per office / month</small>}
            {!!billing?.monthlyDiscountUsd && <small>Includes your {billing.monthlyDiscountUsd.toLocaleString("en-US", { style: "currency", currency: "USD" })} monthly discount</small>}
            {billing && billing.plan !== "managed-calling" && billing.billedLocations == null && <small>Configured price: {(billing.configuredUnitAmountUsd ?? billing.amountUsd).toLocaleString("en-US", { style: "currency", currency: "USD" })} per office / month</small>}
          </div>{billing && !billing.billingExempt && !["active", "trialing", "past_due"].includes(billing.status) && <label className="billing-plan-select">Plan for next subscription<select value={checkoutPlan} onChange={event => setCheckoutPlan(event.target.value as "workspace" | "managed-calling")}><option value="workspace">Referral Workspace - $50 per office / month</option><option value="managed-calling" disabled={!billing.managedCallingConfigured}>Managed Calling - $400 per office / month{!billing.managedCallingConfigured ? " (contact BridgeWay)" : ""}</option></select></label>}<p className="muted">Status: <b>{billingStatusLabel(billing)}</b>{billing?.renewalAt ? ` · Renews ${new Date(billing.renewalAt).toLocaleDateString()}` : ""}{billing?.cancelAtPeriodEnd ? " · Cancels at period end" : ""}</p><div className="billing-actions">{!billing?.billingExempt && !["active", "trialing", "past_due"].includes(billing?.status || "") && <button className={billing?.customerLinked ? "secondary" : "primary"} disabled={!billing?.configured || busy === "billing"} onClick={() => void subscribe()}>Subscribe</button>}<button className={billing?.customerLinked ? "primary" : "secondary"} disabled={!billing?.configured || !billing.customerLinked || busy === "billing"} onClick={() => void manageBilling()}>Manage Billing</button></div>{billing?.billingExempt && <p className="hint">Billing is covered by BridgeWay for this workspace.</p>}{billing && !billing.configured && <p className="hint">Online billing is not available yet. Contact BridgeWay.</p>}{billing?.testMode && <p className="hint">Stripe test mode: no real charges.</p>}{billing?.status === "past_due" && <p className="notice">Your last payment failed. Update your card in Manage Billing to keep referrals flowing.</p>}</section>
          <section className="v3-screen-panel"><h2>Invoices</h2>
            <p>{billing?.customerLinked && billing.configured ? "View invoice history in Manage Billing." : "Invoice history is available through the billing portal when linked."}</p>
          </section></div>
        </section>}


    </>}
    </div></div></main>;
}



