"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Check, Clock3, CreditCard, Ellipsis, Inbox, LayoutDashboard, Network, Radio, Settings, Users, type LucideIcon } from "lucide-react";
import WorkspaceOverview from "./WorkspaceOverview";
import { DashboardMetric, MetricChange } from "./DashboardMetric";
import { DashboardIndicator } from "./DashboardMotion";
import {
  buildSampleReport, demoReferral, isOverdue, needsAttention, officeName, partnerName, readDemoCard, sampleOffices,
  samplePartners, sampleReferrals, sampleStaff, sampleStatuses, staffName, SAMPLE_MONTH,
  type DemoCard, type DemoEvent, type DemoMessage, type DemoView, type SampleReferral,
} from "../lib/sample-dashboard";

/** Sections that exist in the real business workspace. Billing, Settings and Team are shown but not part of the demo. */
const views: { id: DemoView; label: string; accessible: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", accessible: "Overview", icon: LayoutDashboard },
  { id: "inbox", label: "Referrals", accessible: "Referral inbox", icon: Inbox },
  { id: "network", label: "Network", accessible: "Referral network", icon: Network },
];
/** Fixed sample card codes, shaped like real ones. */
const sampleCardCodes = ["7f3a2c91", "b04e6d18", "3c9a51f7", "e28d0b46"];
const sectionTitle: Record<DemoView, string> = { overview: "Overview", inbox: "Referrals", network: "Network" };
const dateLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Denver" });
const dateTimeLabel = new Intl.DateTimeFormat("en-US", { month: "numeric", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Denver", timeZoneName: "short" });

/** The same wording as the real inbox's next-action column. */
function nextAction(item: SampleReferral) {
  if (["Completed", "Won", "Closed"].includes(item.status)) return item.status;
  if (item.nextAction) return item.nextAction;
  switch (item.status) {
    case "New": return "Contact within one business day";
    case "Contacted": return "Agree on a next step";
    case "Scheduled": return "Confirm the next step";
    default: return item.status;
  }
}

function WorkspaceHeading({ title, description, id }: { title: string; description: string; id: string }) {
  return <header className="v3-section-heading"><h1 id={id} tabIndex={-1}>{title}</h1><p>{description}</p></header>;
}

/**
 * The business workspace with sample data, for the public product pages. Overview uses the real
 * WorkspaceOverview and DashboardMetric components; Referrals and Network use the same markup and
 * classes as the signed-in workspace. Nothing here calls the API: every change stays in this tab.
 */
export default function SampleDashboard() {
  const [view, setView] = useState<DemoView>("overview");
  const [month, setMonth] = useState(SAMPLE_MONTH);
  const [referrals, setReferrals] = useState<SampleReferral[]>(sampleReferrals);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set(sampleReferrals.slice(2).map(item => item.id)));
  const [compact, setCompact] = useState(false);
  const [card, setCard] = useState<DemoCard | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("");
  const [officeFilter, setOfficeFilter] = useState("");
  const [readView, setReadView] = useState<"All" | "Unread" | "Read">("All");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);

  const report = useMemo(() => buildSampleReport(referrals, month), [referrals, month]);
  const attention = referrals.filter(needsAttention);
  const trendIndex = report.trend.findIndex(row => row.month === report.month);
  const current = report.trend[trendIndex];
  const previous = report.trend[trendIndex - 1];
  const upTo = report.trend.slice(0, trendIndex + 1);
  const workspaceName = card?.name ?? "Juniper Dental Studio";

  const notify = useCallback((event: DemoEvent["event"]) => {
    if (window.parent !== window) window.parent.postMessage({ type: "bw-demo-event", event } satisfies DemoEvent, window.location.origin);
  }, []);

  const show = useCallback((next: DemoView) => {
    setView(next);
    setSidebarOpen(false);
    window.requestAnimationFrame(() => content.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    const loadCard = () => setCard(readDemoCard());
    loadCard();
    window.addEventListener("bw-demo-card", loadCard);
    window.addEventListener("storage", loadCard);
    return () => { query.removeEventListener("change", update); window.removeEventListener("bw-demo-card", loadCard); window.removeEventListener("storage", loadCard); };
  }, []);

  // The product tour drives the demo with same-origin messages; anything else is ignored.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const message = event.data as Partial<DemoMessage> | null;
      if (!message || message.type !== "bw-demo") return;
      if (message.action === "add-referral" && typeof message.sequence === "number") {
        const referral = demoReferral(message.sequence);
        setMonth(SAMPLE_MONTH);
        setReferrals(rows => rows.some(row => row.id === referral.id) ? rows : [referral, ...rows]);
        notify("referral-added");
      } else if (message.action === "reset") {
        setReferrals(sampleReferrals);
        setReadIds(new Set(sampleReferrals.slice(2).map(item => item.id)));
        setMonth(SAMPLE_MONTH);
        setView("overview");
      } else if (message.action === "view" && (message.view === "overview" || message.view === "inbox" || message.view === "network")) {
        setView(message.view);
      }
    };
    window.addEventListener("message", onMessage);
    notify("ready");
    return () => window.removeEventListener("message", onMessage);
  }, [notify]);

  // Report what kind of control a visitor used (never what they typed) so the host page can count engagement.
  const onContentClick = (event: ReactMouseEvent) => {
    if (!(event.target instanceof Element) || !event.target.closest("button, select, a, input")) return;
    if (event.target.closest(".chart-switch, .v3-report-period, .v3-report-year")) notify("period");
    else if (event.target.closest(".v3-activity-panel, .v3-outcomes")) notify("chart");
    else notify("interaction");
  };

  const filtered = referrals.filter(item => {
    const text = `${item.name} ${partnerName(item.partnerId)} ${item.service}`.toLowerCase();
    if (query && !text.includes(query.trim().toLowerCase())) return false;
    if (statusFilter && item.status !== statusFilter) return false;
    if (ownerFilter === "unassigned" ? !!item.ownerId : ownerFilter && item.ownerId !== ownerFilter) return false;
    if (officeFilter && item.officeId !== officeFilter) return false;
    if (readView === "Unread" && readIds.has(item.id)) return false;
    if (readView === "Read" && !readIds.has(item.id)) return false;
    return true;
  });
  const update = (id: string, change: Partial<SampleReferral>) => {
    setReferrals(rows => rows.map(row => row.id === id ? { ...row, ...change } : row));
    setReadIds(ids => new Set(ids).add(id));
  };

  const change = (value: number) => previous ? <MetricChange change={value} label="vs last month" /> : undefined;
  const logo = card?.logo
    // A data URL the visitor chose on the card page; it never leaves this tab.
    ? <img src={card.logo} alt={workspaceName} />
    : <img src="/brand-logo.png" alt="BridgeWayRefer" width={1508} height={518} />;
  const referralRow = (item: SampleReferral, badge: string, overdue = false) => <span className="workbench-referral">
    <span><strong>{item.name}</strong><small>{partnerName(item.partnerId)} · {item.service}</small></span>
    <span className={overdue ? "staff-badge is-overdue" : "staff-badge"} data-referral-status={!overdue && badge === item.status ? item.status : undefined}>{badge}</span>
  </span>;

  return <main className="staff-shell phase-one workspace-v3" id="main-content" data-sample-dashboard>
    <button className={`staff-sidebar-scrim${sidebarOpen ? " is-visible" : ""}`} aria-label="Dismiss navigation overlay" tabIndex={sidebarOpen ? 0 : -1} onClick={() => setSidebarOpen(false)} />
    <aside id="sample-workspace-navigation" className={`staff-sidebar${sidebarOpen ? " is-open" : ""}`} aria-label="Staff workspace navigation">
      <div className="v3-workspace-brand"><span className="staff-sidebar-brand">{logo}</span></div>
      <button className="staff-sheet-close" type="button" onClick={() => setSidebarOpen(false)}>Close workspace menu</button>
      <nav className="staff-sidebar-nav" aria-label="Workspace sections">
        <div className="staff-nav-group" role="group" aria-label="Workspace">
          <p className="staff-nav-group-title" aria-hidden="true">Workspace</p>
          {views.map(({ id, label, accessible, icon: Icon }) => <a key={id} href={`#${id}`} className={view === id ? "is-active" : undefined}
            aria-current={view === id ? "location" : undefined} aria-label={accessible} title={label}
            onClick={event => { event.preventDefault(); show(id); notify("view"); }}>
            {view === id && <DashboardIndicator group="staff-rail" />}
            <Icon className="staff-nav-icon" size={20} strokeWidth={1.65} aria-hidden="true" /><span className="staff-nav-label">{label}</span>
          </a>)}
          {([["Billing", CreditCard], ["Settings", Settings]] as const).map(([label, Icon]) => <a key={label} aria-disabled="true" title={`${label} is not part of the demo`}>
            <Icon className="staff-nav-icon" size={20} strokeWidth={1.65} aria-hidden="true" /><span className="staff-nav-label">{label}</span>
          </a>)}
        </div>
        <div className="staff-nav-group v3-workspace-extra" role="group" aria-label="Workspace access">
          <a aria-disabled="true" title="Team is not part of the demo"><Users className="staff-nav-icon" size={20} strokeWidth={1.65} aria-hidden="true" /><span className="staff-nav-label">Team</span></a>
        </div>
      </nav>
    </aside>
    <nav className="staff-mobile-tabs" aria-label="Primary staff sections">
      {views.map(({ id, label, accessible, icon: Icon }) => <a key={id} href={`#${id}`} aria-label={accessible} aria-current={view === id ? "location" : undefined}
        onClick={event => { event.preventDefault(); show(id); notify("view"); }}>
        {view === id && <DashboardIndicator group="staff-mobile-nav" />}
        <Icon className="staff-nav-icon" size={20} strokeWidth={1.65} aria-hidden="true" /><span>{label}</span>
      </a>)}
      <button type="button" aria-controls="sample-workspace-navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(value => !value)}>
        <Ellipsis className="staff-nav-icon" size={20} strokeWidth={1.65} aria-hidden="true" /><span>More</span>
      </button>
    </nav>
    <div className="staff-main-column">
      <header className="staff-topbar">
        <span className="v3-mobile-brand">{logo}</span>
        <div className="v3-workspace-crumb"><b>{workspaceName}</b> / {sectionTitle[view]}</div>
      </header>
      <div className="staff-content" ref={content} onClick={onContentClick}>
        <p className="notice" data-demo-notice><strong>Interactive demo</strong> - Sample data only. Changes stay in this browser tab.</p>

        {view === "overview" && <WorkspaceOverview report={report} availableMonths={report.availableMonths} month={month} onMonth={setMonth}
          compact={compact} refreshing={false} onRefresh={() => undefined}
          metrics={<>
            <DashboardMetric label="Submissions" tone="sage" icon={Inbox} value={current.total} status="ready" scope={month} trend={upTo.map(row => row.total)} primary>{previous && change(current.total - previous.total)}</DashboardMetric>
            <DashboardMetric label="Referral link opens" tone="blue" icon={Radio} value={current.opens} status="ready" scope={month} trend={upTo.map(row => row.opens)}>{previous && change(current.opens - previous.opens)}</DashboardMetric>
            <DashboardMetric label="Completed referrals" tone="lavender" icon={Check} value={current.outcomes} status="ready" scope={month} trend={upTo.map(row => row.outcomes)}>{previous && change(current.outcomes - previous.outcomes)}</DashboardMetric>
            <DashboardMetric label="Needs attention" tone="amber" icon={Clock3} value={attention.length} status="ready" scope="workspace">
              <a className="bw-metric-link" href="#inbox" onClick={event => { event.preventDefault(); setStatusFilter(""); show("inbox"); }}>View referral queue</a>
              <span>{referrals.filter(item => item.status === "New").length} new</span>
            </DashboardMetric>
          </>}
          queues={<section className="v3-overview-queues" aria-label="Follow-up"><div className="workbench-queues">
            <section className="card staff-attention workbench-attention" aria-labelledby="staff-attention-title">
              <header><h2 id="staff-attention-title">Needs attention</h2>
                <a href="#inbox" onClick={event => { event.preventDefault(); show("inbox"); }}>Review queue →</a>
              </header>
              <ul>{[...attention].sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)) || Date.parse(a.createdAt) - Date.parse(b.createdAt)).slice(0, 5).map(item => <li key={item.id}>
                {referralRow(item, isOverdue(item) ? "Overdue" : item.status === "New" ? "New" : "Unassigned", isOverdue(item))}
              </li>)}</ul>
              {!attention.length && <p className="muted">You’re all caught up. No referrals need follow-up right now.</p>}
            </section>
            <section className="card bw-workspace-nfc" aria-labelledby="workspace-nfc-title">
              <div className="bw-nfc-card-art" aria-hidden="true">
                <Radio size={18} />
                <img src="/brand-mark-white.png" alt="" width={36} height={36} />
                <span>BridgeWayRefer</span>
              </div>
              <div>
                <h2 id="workspace-nfc-title">Your NFC cards</h2>
                <p>View card assignments, copy referral links, and preview the patient form.</p>
                <a href="#network" onClick={event => { event.preventDefault(); show("network"); }}>View NFC cards <span aria-hidden="true">→</span></a>
              </div>
            </section>
          </div></section>}
        />}

        {view === "inbox" && <section className="inbox-section" id="inbox" aria-labelledby="inbox-title">
          <WorkspaceHeading title="Referrals" id="inbox-title" description="Review, assign and follow up on referrals." />
          <div className="v3-screen-panel v3-referral-panel">
            <div className="staff-inbox-controls">
              <label className="staff-inbox-search" htmlFor="inbox-search">
                <span className="sr-only">Search</span>
                <input id="inbox-search" type="search" value={query} onChange={e => setQuery(e.target.value)} maxLength={120} placeholder="Search referrals" />
              </label>
              <select aria-label="Filter by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option>{sampleStatuses.map(status => <option key={status}>{status}</option>)}
              </select>
              <select aria-label="Filter by assignee" value={ownerFilter} onChange={event => setOwnerFilter(event.target.value)}>
                <option value="">All assignees</option><option value="unassigned">Unassigned</option>
                {sampleStaff.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
              </select>
              <select aria-label="Filter by receiving office" value={officeFilter} onChange={event => setOfficeFilter(event.target.value)}>
                <option value="">All receiving offices</option>
                {sampleOffices.map(office => <option key={office.id} value={office.id}>{office.name}</option>)}
              </select>
            </div>
            <div className="v3-inbox-secondary">
              <div className="staff-inbox-views" role="group" aria-label="Filter by read status">
                {(["All", "Unread", "Read"] as const).map(item => <button key={item} type="button" className="staff-inbox-text-button" aria-pressed={readView === item}
                  aria-controls="referrals" onClick={() => setReadView(item)}>{readView === item && <DashboardIndicator group="staff-read-view" />}<span>{item}</span></button>)}
              </div>
            </div>
            <div className="referrals staff-referrals" id="referrals">
              {!filtered.length && <p className="empty" role="status">No referrals match these filters.</p>}
              {!!filtered.length && <div className="staff-referral-table-wrap"><table className="staff-referral-table"><thead><tr>
                <th scope="col">Referral</th><th scope="col">Referring partner</th><th scope="col">Receiving location</th><th scope="col">Status</th><th scope="col">Assigned staff</th><th scope="col">Received</th><th scope="col">Next action</th>
              </tr></thead><tbody>{filtered.map(item => {
                const overdue = isOverdue(item);
                const followup = needsAttention(item);
                return <tr key={item.id} className="staff-referral-primary-row" data-demo-referral={item.demo || undefined}>
                  <th scope="row"><h3 className="staff-referral-name">{item.name}</h3>
                    {!readIds.has(item.id) && <span className="staff-inbox-unread">Unread</span>}
                    {followup && <span className={`staff-badge${overdue ? " is-overdue" : ""}`}>{overdue ? "Overdue" : item.status === "New" ? "New" : "Unassigned"}</span>}</th>
                  <td data-label="Partner">{partnerName(item.partnerId)}</td>
                  <td data-label="Location">{officeName(item.officeId)}</td>
                  <td data-label="Status"><label className="sr-only" htmlFor={`status-${item.id}`}>Status for {item.name}</label>
                    <select id={`status-${item.id}`} className="staff-referral-status" value={item.status} onChange={e => update(item.id, { status: e.target.value })}>
                      {sampleStatuses.map(status => <option key={status}>{status}</option>)}
                    </select></td>
                  <td data-label="Assigned staff"><label className="sr-only" htmlFor={`owner-${item.id}`}>Assigned staff for {item.name}</label>
                    <select id={`owner-${item.id}`} value={item.ownerId} onChange={e => update(item.id, { ownerId: e.target.value })}>
                      <option value="">Unassigned</option>{sampleStaff.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                    </select></td>
                  <td data-label="Received"><time dateTime={item.createdAt}>{dateLabel.format(new Date(item.createdAt))}</time></td>
                  <td data-label="Next action"><div>{item.demo && <span className="bw-referral-saved" aria-hidden="true" />}
                    {nextAction(item)}
                    {item.nextActionAt && <small className="staff-referral-meta"><time dateTime={item.nextActionAt}>{dateTimeLabel.format(new Date(item.nextActionAt))}</time></small>}
                    {item.ownerId && <small className="staff-referral-meta">{staffName(item.ownerId)}</small>}</div></td>
                </tr>;
              })}</tbody></table></div>}
            </div>
          </div>
        </section>}

        {view === "network" && <section className="doctors" aria-labelledby="network-title">
          <WorkspaceHeading title="Network" id="network-title" description="View referring partners and NFC cards." />
          <div className="v3-screen-pair v3-network-grid">
            <section className="v3-screen-panel" aria-labelledby="network-partners">
              <h2 id="network-partners">Referring partners</h2>
              <ul className="v3-directory-list">{samplePartners.map(partner => <li key={partner.id}><b>{partner.name}</b><span className="v3-status-pill">Active</span></li>)}</ul>
            </section>
            <section className="v3-screen-panel" aria-labelledby="network-offices">
              <h2 id="network-offices">Receiving offices</h2>
              <ul className="v3-directory-list">{sampleOffices.map(office => <li key={office.id}><b>{office.name}</b><span className="v3-status-pill">Active</span></li>)}</ul>
            </section>
            <section className="v3-screen-panel" aria-labelledby="network-cards">
              <h2 id="network-cards">NFC cards</h2>
              <p>Each card sends referrals to one office and credits one partner.</p>
              <div className="partner-card-list">{samplePartners.map((partner, i) => <article className="card-row" key={partner.id}>
                <div><strong>{partner.name}’s card</strong><small>Sends referrals to {sampleOffices[i % 2].name}</small>
                  <small className="v3-card-code">Card code {sampleCardCodes[i]}…</small><span className="v3-status-pill">Active</span></div>
              </article>)}</div>
            </section>
          </div>
        </section>}
      </div>
    </div>
  </main>;
}
