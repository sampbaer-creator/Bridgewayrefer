"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Clock3, CreditCard, Ellipsis, GraduationCap, MailPlus, MonitorPlay, PlayCircle, Shield, Smartphone, Users, type LucideIcon } from "lucide-react";
import AccountMenu from "./AccountMenu";
import { DashboardIndicator } from "./DashboardMotion";
import SalesDemoPanel from "./SalesDemoPanel";
import type { Person } from "./SalesPeople";
import SetupLinkShare from "./SetupLinkShare";
import { emailLabels, nextSteps, planLabels, SetupLinkForm, SetupNotices, statusLabels, useSetupLinks, type Customer } from "./SetupLinks";
import { useStaffWalkthrough } from "./StaffWalkthrough";
import { SALES_PRACTICE_PATH } from "../lib/demo";
import { useReducedMotionPreference } from "../lib/reduced-motion";
import { useSectionExit } from "../lib/section-exit";
import { closeSidePanel, outsideSidePanel } from "../lib/side-panel";
import { walkthroughVideo } from "../lib/walkthrough-video";

const sections = [
  { id: "customers", label: "Customers", tab: "Customers", icon: Users },
  { id: "new", label: "New customer", tab: "New", icon: MailPlus },
  { id: "demo", label: "Show a demo", tab: "Demo", icon: MonitorPlay },
] as const;
type Section = typeof sections[number]["id"];

const columns = [
  { id: "todo", title: "Follow up", empty: "No one to follow up with." },
  { id: "progress", title: "Setting up", empty: "No one is setting up." },
  { id: "completed", title: "All set", empty: "No customers here yet." },
] as const;
const columnOf = (status: string) => status === "Owner account connected" ? "completed"
  : ["Link opened", "Awaiting payment", "Payment confirmed"].includes(status) ? "progress" : "todo";

const label = (status: string) => statusLabels[status] ?? status;
const plan = (c: Customer) => planLabels[c.plan] ?? c.plan;
/** Until the customer fills in a business name, the API calls them "Setup invitation". */
const title = (c: Customer) => c.name === "Setup invitation" ? c.ownerName || c.ownerEmail : c.name;
const day = (value: string) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function NavIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon className="staff-nav-icon" size={20} strokeWidth={1.65} aria-hidden="true" />;
}
function StatusBadge({ status }: { status: string }) {
  return <span className="staff-badge sales-badge" data-column={columnOf(status)}>{label(status)}</span>;
}
function Heading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <header className="v3-section-heading sales-heading"><div><h1 id="sales-section-title" tabIndex={-1}>{title}</h1><p>{description}</p></div>{action}</header>;
}

function CustomerPanel({ customer: c, busy, error, viewOnly, onNewLink, onClose, children }: { customer: Customer; busy: boolean; error: string; viewOnly: boolean; onNewLink: (sendEmail: boolean) => void; onClose: () => void; children?: ReactNode }) {
  const reducedMotion = useReducedMotionPreference(), pressedOutside = useRef(false);
  return <dialog className="card referral-detail-panel sales-customer-panel" aria-labelledby="sales-customer-title"
    ref={node => { if (node && !node.open) node.showModal(); }} onClose={onClose}
    onCancel={event => { event.preventDefault(); closeSidePanel(event.currentTarget, reducedMotion); }}
    // The press must also start outside, so dragging to select text in the panel does not close it.
    onMouseDown={event => { pressedOutside.current = outsideSidePanel(event); }}
    onClick={event => { if (pressedOutside.current && outsideSidePanel(event)) closeSidePanel(event.currentTarget, reducedMotion); }}>
    <header className="referral-panel-heading">
      <div><h2 id="sales-customer-title">{title(c)}</h2><p className="workbench-referral-source">{plan(c)}{c.priceLabel && ` · ${c.priceLabel}`}</p></div>
      <button autoFocus className="secondary" type="button" onClick={event => closeSidePanel(event.currentTarget.closest("dialog"), reducedMotion)}>Close details</button>
    </header>
    <p className="sales-next-step"><StatusBadge status={c.status} /> {nextSteps[c.status]}</p>
    {error && <p className="error-message" role="alert">{error}</p>}
    {children}
    <dl className="sales-facts">
      <div><dt>Contact</dt><dd>{c.ownerName && <>{c.ownerName}<br /></>}<a href={`mailto:${encodeURIComponent(c.ownerEmail)}`}>{c.ownerEmail}</a>{c.ownerSignedIn && <small>Has signed in</small>}</dd></div>
      {c.cardRequest && <div><dt>Cards</dt><dd>{c.cardRequest.quantity} {c.cardRequest.material}{c.cardRequest.finish && ` · ${c.cardRequest.finish}`}<small>{c.readyToEngrave ? "Ready to make" : "Don’t make yet: not paid"}</small>
        {!!c.cardRequest.partners?.length && <small>For: {c.cardRequest.partners.join(", ")}</small>}
        {c.cardRequest.logoUrl && <small><a href={c.cardRequest.logoUrl} target="_blank" rel="noreferrer">View logo</a></small>}</dd></div>}
      <div><dt>Added</dt><dd>{day(c.createdAt)}{c.selfSetup && <small>Started from the demo email</small>}{c.testMode && <small>Sandbox workspace</small>}</dd></div>
      {c.linkExpiresAt && c.canIssueLink && <div><dt>Setup link</dt><dd>{c.status === "Link expired" ? "Expired" : "Expires"} {day(c.linkExpiresAt)}</dd></div>}
      {c.lastEmail && <div><dt>Last email</dt><dd>{c.lastEmail}</dd></div>}
      {c.notes && <div><dt>Notes</dt><dd>{c.notes}</dd></div>}
    </dl>
    {c.plan === "corporate" ? <a className="secondary" href={`mailto:${encodeURIComponent(c.ownerEmail)}?subject=${encodeURIComponent("BridgeWay setup for " + c.name)}`}>Contact owner</a>
      : c.canIssueLink && <section className="sales-new-link" aria-labelledby="sales-new-link-title">
        <h3 id="sales-new-link-title">Send a new link</h3>
        <p className="muted">It replaces the old one, so the old link stops working.</p>
        <div className="billing-actions">
          <button type="button" className="primary" disabled={viewOnly || busy} onClick={() => onNewLink(true)}>Email it</button>
          <button type="button" className="secondary" disabled={viewOnly || busy} onClick={() => onNewLink(false)}>Copy or text it</button>
        </div>
      </section>}
  </dialog>;
}

const viewKey = "bridgeway:sales-view";

function SalesSections({ section, practice, viewing, walkthrough }: { section: Section; practice: boolean; viewing?: string; walkthrough: () => void }) {
  const { customers, config, error, busy, issued, load, create, newLink } = useSetupLinks(viewing);
  const [view, setView] = useState<"board" | "list">("board"), [query, setQuery] = useState(""), [status, setStatus] = useState("");
  const [openId, setOpenId] = useState(""), [origin, setOrigin] = useState("50%"), [refreshing, setRefreshing] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  useEffect(() => { try { if (localStorage.getItem(viewKey) === "list") setView("list"); } catch { /* Storage is optional. */ } }, []);
  function chooseView(next: "board" | "list") { setView(next); try { localStorage.setItem(viewKey, next); } catch { /* Storage is optional. */ } }
  function open(c: Customer, element: HTMLElement) {
    const box = element.getBoundingClientRect();
    trigger.current = element; setOrigin(`${box.top + box.height / 2}px`); setOpenId(c.businessId);
  }

  const search = query.trim().toLowerCase();
  const shown = (customers ?? []).filter(c => (!status || c.status === status)
    && (!search || [c.name, c.ownerName, c.ownerEmail].some(value => value?.toLowerCase().includes(search))));
  const statuses = [...new Set((customers ?? []).map(c => c.status))];
  const active = customers?.find(c => c.businessId === openId);
  const share = issued && <SetupLinkShare key={issued.link} link={issued.link} businessName={issued.businessName} ownerName={issued.ownerName} phone={issued.phone} note={emailLabels[issued.email]} />;

  return <>
    {section !== "demo" && <SetupNotices config={config} practice={practice} />}
    {section !== "demo" && !active && error && <p className="error-message" role="alert">{error}</p>}

    {/* The board and filters take their styles from the staff referral inbox, which are scoped to this id. */}
    {section === "customers" && <section className="inbox-section" id="inbox" aria-labelledby="sales-section-title">
      <Heading title="Customers" description={viewing ? "The customers this salesperson added, and where each one is in setup." : "Everyone you’ve added, and where each one is in setup."}
        action={!viewing && <a className="primary sales-heading-action" href="#new"><MailPlus size={17} aria-hidden="true" />New customer</a>} />
      <div className="v3-screen-panel v3-referral-panel">
        <div className="staff-inbox-controls">
          <label className="staff-inbox-search"><span className="sr-only">Search customers</span>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} maxLength={120} placeholder="Search customers" /></label>
          <select aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All statuses</option>{statuses.map(value => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </div>
        <div className="v3-inbox-secondary">
          <div className="staff-inbox-views bw-view-toggle" role="group" aria-label="Customer view">
            {([["board", "Board"], ["list", "List"]] as const).map(([value, text]) => <button key={value} type="button" className="staff-inbox-text-button" aria-pressed={view === value} onClick={() => chooseView(value)}>{text}</button>)}
          </div>
          <button className="secondary v3-inbox-refresh" type="button" disabled={refreshing} onClick={() => { setRefreshing(true); void load().finally(() => setRefreshing(false)); }}>{refreshing ? "Refreshing…" : "Refresh"}</button>
        </div>
        {!customers ? !error && <p className="empty" role="status">Loading customers…</p>
          : !shown.length ? <p className="empty" role="status">{customers.length ? "No customers match." : viewing ? "They haven’t added any customers yet." : "No customers yet. Choose New customer to send your first setup link."}</p>
          : view === "board" ? <div className="bw-board" role="group" aria-label="Customer board">{columns.map(column => {
            const cards = shown.filter(c => columnOf(c.status) === column.id);
            return <section key={column.id} className="bw-board-column" data-column={column.id} aria-labelledby={`sales-${column.id}`}>
              <header className="bw-board-column-head"><h2 id={`sales-${column.id}`}><span className="bw-board-dot" aria-hidden="true" />{column.title}</h2>
                <span className="bw-board-count"><span className="sr-only">Customers: </span>{cards.length}</span></header>
              {cards.length ? <ul className="bw-board-list">{cards.map(c => <li key={c.businessId} className="bw-board-item">
                <button type="button" className="bw-board-card" aria-haspopup="dialog" onClick={event => open(c, event.currentTarget)}>
                  <span className="bw-board-card-top"><span className="bw-board-card-name">{title(c)}</span><StatusBadge status={c.status} /></span>
                  <small className="bw-board-card-source">{[c.name === "Setup invitation" ? "" : c.ownerName || c.ownerEmail, plan(c)].filter(Boolean).join(" · ")}</small>
                  <span className="bw-board-card-foot"><span className="bw-board-card-outreach">{column.id === "completed" ? <Check size={14} aria-hidden="true" /> : <Clock3 size={14} aria-hidden="true" />}{nextSteps[c.status] ?? `Added ${day(c.createdAt)}`}</span></span>
                </button></li>)}</ul> : <p className="bw-board-empty">{column.empty}</p>}
            </section>;
          })}</div>
          : <div className="staff-referral-table-wrap"><table className="staff-referral-table sales-table"><thead><tr><th scope="col">Customer</th><th scope="col">Contact</th><th scope="col">Plan</th><th scope="col">Status</th><th scope="col">Next step</th><th scope="col">Added</th></tr></thead><tbody>
            {shown.map(c => <tr key={c.businessId} className="staff-referral-primary-row">
              <th scope="row"><span className="staff-referral-name"><button type="button" className="staff-inline-detail-toggle" aria-haspopup="dialog" onClick={event => open(c, event.currentTarget)}>{title(c)}</button></span></th>
              <td data-label="Contact">{c.ownerName && <>{c.ownerName}<br /></>}<small>{c.ownerEmail}</small></td>
              <td data-label="Plan">{plan(c)}{c.discounted && c.priceLabel && <><br /><small>{c.priceLabel}</small></>}</td>
              <td data-label="Status"><StatusBadge status={c.status} /></td>
              <td data-label="Next step">{nextSteps[c.status]}</td>
              <td data-label="Added">{day(c.createdAt)}</td>
            </tr>)}
          </tbody></table></div>}
      </div>
    </section>}

    {section === "new" && <section className="sales-new" aria-labelledby="sales-section-title">
      <Heading title="New customer" description="Send a new customer their own setup link." />
      {issued?.added && share}
      <div className="v3-screen-pair">
        <div className="v3-screen-panel"><SetupLinkForm config={config} busy={busy === "create"} disabled={Boolean(viewing)} onCreate={create} /></div>
        <aside className="v3-screen-panel" aria-labelledby="sales-steps-title">
          <h2 id="sales-steps-title">What happens next</h2>
          <ol className="sales-steps">
            <li><NavIcon icon={MailPlus} /><div><strong>They get the link</strong><p>By email, or you text it or show them the code to scan.</p></div></li>
            <li><NavIcon icon={Smartphone} /><div><strong>They check their details</strong><p>They sign in with Google or Microsoft first.</p></div></li>
            <li><NavIcon icon={CreditCard} /><div><strong>They choose cards and pay</strong><p>Free customers skip the payment.</p></div></li>
            <li><NavIcon icon={Check} /><div><strong>Their dashboard opens</strong><p>You’ll see them move to All set.</p></div></li>
          </ol>
        </aside>
      </div>
    </section>}

    {section === "demo" && <section aria-labelledby="sales-section-title">
      <Heading title="Show a demo" description="Sample data only. You can click anything without breaking it." />
      <SalesDemoPanel />
      <div className="v3-walkthrough sales-video">
        <img src={walkthroughVideo.poster} alt="" width={1280} height={720} />
        <div className="v3-walkthrough-copy"><h2>Play the 90-second walkthrough</h2><p>A short video of a referral arriving, the follow-up and the dashboard.</p></div>
        <div className="v3-walkthrough-actions"><button type="button" className="secondary" aria-haspopup="dialog" onClick={walkthrough}>Watch the video</button></div>
      </div>
    </section>}

    {active && <div style={{ display: "contents", "--bw-detail-origin": origin } as CSSProperties}>
      <CustomerPanel key={active.businessId} customer={active} busy={busy === active.businessId} error={error} viewOnly={Boolean(viewing)} onNewLink={sendEmail => void newLink(active, sendEmail)}
        onClose={() => { setOpenId(""); trigger.current?.focus({ preventScroll: true }); trigger.current = null; }}>
        {issued?.businessId === active.businessId && share}
      </CustomerPanel>
    </div>}
  </>;
}

type Props = {
  email: string;
  /** Shows the way back to the admin console. */
  admin?: boolean;
  /** Sample customers, under /demo. */
  practice?: boolean;
  /** A platform admin looking at salespeople's pages. Null while the list loads. */
  people?: Person[] | null;
  peopleError?: string;
  /** The salesperson being viewed. */
  person?: Person;
  onPerson?: (id: string) => void;
};

/** The sales page: the staff dashboard's layout, with a salesperson's customers, setup links and demos. */
export default function SalesWorkspace({ email, admin = false, practice = false, people, peopleError, person, onPerson }: Props) {
  const [section, setSection] = useState<Section>("customers");
  const { shown, leaving, armExit } = useSectionExit(section);
  const [menuOpen, setMenuOpen] = useState(false), [collapsed, setCollapsed] = useState(false), [phone, setPhone] = useState(false);
  const menu = useRef<HTMLElement>(null), menuTrigger = useRef<HTMLButtonElement>(null), entered = useRef<Section | "">("");
  const walkthrough = useStaffWalkthrough();
  const viewingOthers = people !== undefined;

  useEffect(() => {
    const media = window.matchMedia("(max-width: 860px)"), update = () => setPhone(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const sync = () => { const hash = window.location.hash.slice(1); setSection(sections.find(s => s.id === hash)?.id ?? "customers"); };
    const change = () => { armExit(); sync(); };
    sync(); window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [armExit]);
  useEffect(() => {
    window.scrollTo(0, 0);
    const previous = entered.current; entered.current = shown;
    if (!previous || previous === shown) return;
    const frame = requestAnimationFrame(() => document.getElementById("sales-section-title")?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [shown]);
  const closeMenu = useCallback(() => { setMenuOpen(false); menuTrigger.current?.focus(); }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const frame = requestAnimationFrame(() => menu.current?.querySelector<HTMLElement>("nav a:not([data-dock-link]), .staff-sheet-close")?.focus());
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") closeMenu(); };
    window.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("keydown", key); };
  }, [menuOpen, closeMenu]);

  const account = <AccountMenu account={{ email }} area="sales" platformAdmin={admin} />;
  return <main className={`staff-shell phase-one workspace-v3 sales-shell${collapsed ? " v3-rail-collapsed" : ""}`} id="main-content">
    {walkthrough.dialog}
    <button className={`staff-sidebar-scrim${menuOpen ? " is-visible" : ""}`} aria-label="Dismiss navigation overlay" tabIndex={menuOpen ? 0 : -1} onClick={closeMenu} />
    <aside ref={menu} id="sales-navigation" className={`staff-sidebar${menuOpen ? " is-open" : ""}`} aria-label="Sales navigation">
      <div className="v3-workspace-brand">
        <a className="staff-sidebar-brand" href="/" aria-label="BridgeWayRefer home"><img src="/brand-logo.png" alt="" width={1508} height={518} /></a>
        <button className="v3-rail-toggle" type="button" aria-label="Toggle sidebar" aria-controls="sales-navigation" aria-expanded={!collapsed} onClick={() => setCollapsed(value => !value)}>{collapsed ? "›" : "‹"}</button>
      </div>
      <button className="staff-sheet-close" type="button" onClick={closeMenu}>Close menu</button>
      <nav className="staff-sidebar-nav" aria-label="Sales sections">
        <div className="staff-nav-group" role="group" aria-label="Sales">
          <p className="staff-nav-group-title" aria-hidden="true">Sales</p>
          {sections.map(({ id, label: name, icon }) => <a key={id} href={`#${id}`} className={section === id ? "is-active" : undefined} aria-current={section === id ? "location" : undefined}
            aria-label={name} title={name} data-dock-link="true">{section === id && <DashboardIndicator group="sales-rail" />}<NavIcon icon={icon} /><span className="staff-nav-label">{name}</span></a>)}
        </div>
        <div className="staff-nav-group v3-workspace-extra" role="group" aria-label="More">
          <a href={`/how-it-works#${walkthroughVideo.anchor}`} aria-label="Watch walkthrough" aria-haspopup="dialog" title="Watch walkthrough" onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault(); setMenuOpen(false); walkthrough.open();
          }}><NavIcon icon={PlayCircle} /><span className="staff-nav-label">Watch walkthrough</span></a>
          {!practice && <a href={SALES_PRACTICE_PATH} aria-label="Practice page" title="Practice page"><NavIcon icon={GraduationCap} /><span className="staff-nav-label">Practice page</span></a>}
          {admin && <a href="/admin" className="staff-sidebar-admin-link" aria-label="Platform admin" title="Platform admin"><NavIcon icon={Shield} /><span className="staff-nav-label">Platform administration</span></a>}
        </div>
      </nav>
      {phone && <div className="v3-drawer-account">{account}</div>}
    </aside>
    <nav className="staff-mobile-tabs" aria-label="Primary sales sections">
      {sections.map(({ id, tab, label: name, icon }) => <a key={id} href={`#${id}`} aria-label={name} aria-current={section === id ? "location" : undefined} onClick={() => setMenuOpen(false)}>
        {section === id && <DashboardIndicator group="sales-mobile-nav" />}<NavIcon icon={icon} /><span>{tab}</span></a>)}
      <button ref={menuTrigger} type="button" aria-controls="sales-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}><NavIcon icon={Ellipsis} /><span>More</span></button>
    </nav>
    <div className="staff-main-column">
      <header className="staff-topbar">
        <a href="/" className="v3-mobile-brand" aria-label="BridgeWayRefer home"><img src="/brand-logo.png" alt="" width={1508} height={518} /></a>
        <div className="v3-workspace-crumb"><b>Sales</b> / {sections.find(s => s.id === section)!.label}</div>
        {!!people?.length && <label className="staff-workspace-label"><span className="sr-only">Sales page for</span>
          <select value={person?.id ?? ""} onChange={event => onPerson?.(event.target.value)}>{people.map(p => <option key={p.id} value={p.id}>{p.email}</option>)}</select></label>}
        {!phone && <div className="staff-topbar-user">{account}</div>}
      </header>
      <div className="staff-content" data-leaving={leaving || undefined}>
        {person && <p className="notice"><strong>Viewing {person.email}.</strong> This is what they see. It’s view only. To send a setup link yourself, use <a href="/admin#onboarding">Setup links in Admin</a>.</p>}
        {viewingOthers && !person && shown !== "demo"
          ? peopleError ? <p className="error-message" role="alert">{peopleError}</p>
            : people ? <section className="workspace-empty">No one has sales access yet. Add a salesperson in <a href="/admin#onboarding">Admin, under Setup links</a>.</section>
            : <p role="status">Loading salespeople…</p>
          : <SalesSections key={person?.id ?? "own"} section={shown} practice={practice} viewing={person?.id} walkthrough={walkthrough.open} />}
      </div>
    </div>
  </main>;
}
