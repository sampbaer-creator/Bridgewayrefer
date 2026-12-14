"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type Announcements, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { Building2, CalendarClock, Clock3, CreditCard, LayoutGrid, List, Mail, MessageSquare, Phone, Plus, RefreshCw, Search, Upload, User, X } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useConfirm } from "./ConfirmDialog";
import { captureReturnFocus, returnFocus } from "../lib/navigation";
import {
  COOL_DOWN_DAYS, contactedRecently, crmActivityLabels, crmMatches, crmOutcomeLabels, crmSourceLabels, crmStages, parseCrmCsv, relativeTime,
  type CrmActivity, type CrmActivityKind, type CrmContact, type CrmKind, type CrmOutcome, type CrmStage, type CrmSubscription,
} from "../lib/crm";

export type OutreachBusiness = { businessId: string; name: string; billingStatus: string; billingExempt?: boolean };

const VIEW_KEY = "bridgeway:outreach-view";
const stageTitle = Object.fromEntries(crmStages.map(s => [s.id, s.title])) as Record<CrmStage, string>;
const billingLabels: Record<string, string> = { active: "Active", trialing: "Trialing", past_due: "Past due", unpaid: "Unpaid", canceled: "Cancelled", incomplete: "Incomplete", not_configured: "No subscription" };
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function initials(name?: string) {
  if (!name) return "?";
  const words = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
}
function outreachText(c: CrmContact) {
  if (!c.lastOutreachAt || !c.lastOutreachKind) return "Not contacted yet";
  return [`${crmActivityLabels[c.lastOutreachKind]} ${relativeTime(c.lastOutreachAt)}`, c.lastOutreachBy && `by ${c.lastOutreachBy}`, c.lastOutreachOutcome && crmOutcomeLabels[c.lastOutreachOutcome]].filter(Boolean).join(" · ");
}
const OutreachIcon = ({ kind }: { kind?: string | null }) => {
  const Icon = kind === "text" ? MessageSquare : kind === "email" ? Mail : kind === "call" ? Phone : kind === "meeting" ? CalendarClock : Clock3;
  return <Icon size={14} aria-hidden="true" />;
};

/** The Stripe subscription for a linked workspace, falling back to the billing status stored on the workspace. */
type Billing = { status: string; plan?: string; monthly?: number | null; cancelling?: boolean; renews?: number; exempt?: boolean } | null;

function BillingBadge({ billing }: { billing: Billing }) {
  if (!billing) return null;
  const label = billing.exempt ? "Billing exempt" : billingLabels[billing.status] ?? billing.status;
  return <span className="crm-chip" data-billing={billing.exempt ? "exempt" : billing.status}>
    <CreditCard size={12} aria-hidden="true" />{label}{typeof billing.monthly === "number" && billing.status !== "canceled" ? ` · ${usd(billing.monthly)}/mo` : ""}
  </span>;
}

function CardBody({ c, billing }: { c: CrmContact; billing: Billing }) {
  const KindIcon = c.kind === "organization" ? Building2 : User;
  return <>
    <span className="crm-card-top">
      <span className="crm-card-name"><KindIcon size={14} aria-hidden="true" />{c.name}</span>
      <span className="crm-avatar" title={c.owner || "No owner"} aria-label={c.owner ? `Owner ${c.owner}` : "No owner"}>{initials(c.owner)}</span>
    </span>
    {(c.organization || c.role) && <small className="crm-card-sub">{[c.role, c.kind === "person" ? c.organization : ""].filter(Boolean).join(" · ")}</small>}
    {(billing || contactedRecently(c) || c.source === "walkthrough" || c.suggestedBusinessId) && <span className="crm-card-chips">
      <BillingBadge billing={billing} />
      {contactedRecently(c) && c.stage !== "customer" && <span className="crm-chip" data-tone="recent">Contacted recently</span>}
      {c.source === "walkthrough" && <span className="crm-chip">Walkthrough</span>}
      {!billing && c.suggestedBusinessId && <span className="crm-chip" data-tone="suggest">Workspace match</span>}
    </span>}
    <span className="crm-card-foot"><OutreachIcon kind={c.lastOutreachKind} />{outreachText(c)}</span>
  </>;
}

function BoardCard({ c, billing, busy, onOpen }: { c: CrmContact; billing: Billing; busy: boolean; onOpen: (c: CrmContact) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: c.id, disabled: busy });
  return <li className="crm-item">
    <button ref={setNodeRef} type="button" className={`crm-card${isDragging ? " is-dragging" : ""}`} data-stage={c.stage} aria-haspopup="dialog" aria-busy={busy || undefined}
      {...attributes} {...listeners} aria-roledescription="Draggable contact" aria-label={`${c.name}, ${stageTitle[c.stage]}. Press space to move, enter to open.`}
      onClick={() => onOpen(c)}
      onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); onOpen(c); return; } listeners?.onKeyDown?.(event); }}>
      <CardBody c={c} billing={billing} />
    </button>
  </li>;
}

function Column({ id, title, count, children }: { id: CrmStage; title: string; count: number; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return <section ref={setNodeRef} className={`crm-column${isOver ? " is-over" : ""}`} data-stage={id} aria-labelledby={`crm-col-${id}`}>
    <header className="crm-column-head"><h3 id={`crm-col-${id}`}><span className="crm-dot" aria-hidden="true" />{title}</h3><span className="crm-count">{count}</span></header>
    {children}
  </section>;
}

/** A modal built on <dialog>, matching the confirm dialog's look. */
function Modal({ title, subtitle, onClose, wide, children }: { title: string; subtitle?: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const id = useId();
  return <dialog className={`bw-confirm-dialog crm-dialog${wide ? " is-wide" : ""}`} aria-labelledby={`${id}-t`}
    ref={node => { if (node && !node.open) node.showModal(); }} onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="crm-dialog-head"><div><h2 id={`${id}-t`}>{title}</h2>{subtitle && <p className="muted">{subtitle}</p>}</div>
      <button type="button" className="crm-icon-button" aria-label="Close" onClick={onClose}><X size={18} aria-hidden="true" /></button></header>
    {children}
  </dialog>;
}

type Prompt =
  | { mode: "outreach"; contact: CrmContact; moving?: boolean; resolve: (r: { kind: CrmActivityKind; outcome: CrmOutcome; body: string } | null) => void }
  | { mode: "lost"; contact: CrmContact; resolve: (reason: string | null) => void };

export default function AdminOutreach({ businesses, subscriptions, stripeConnected, onOpenBusiness, summary }: {
  businesses: OutreachBusiness[];
  subscriptions: CrmSubscription[];
  stripeConnected: boolean;
  onOpenBusiness: (businessId: string) => void;
  /** The revenue snapshot shown above the board. */
  summary?: ReactNode;
}) {
  const [contacts, setContacts] = useState<CrmContact[] | null>(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [view, setView] = useState<"board" | "list">("board");
  const [query, setQuery] = useState(""), [kindFilter, setKindFilter] = useState(""), [ownerFilter, setOwnerFilter] = useState(""), [stageFilter, setStageFilter] = useState("");
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [placed, setPlaced] = useState<Record<string, CrmStage>>({});
  const [dragging, setDragging] = useState<CrmContact | null>(null);
  const [openId, setOpenId] = useState(""), [adding, setAdding] = useState(false), [importing, setImporting] = useState(false);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const opener = useRef<HTMLElement | null>(null);

  const load = useCallback(async () => {
    try { setContacts((await api<{ contacts?: CrmContact[] }>("/api/admin/crm")).contacts ?? []); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Outreach could not be loaded."); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const saved = window.localStorage.getItem(VIEW_KEY); if (saved === "list" || saved === "board") setView(saved); }, []);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(""), 4000); return () => window.clearTimeout(t); }, [notice]);

  const businessById = useMemo(() => new Map(businesses.map(b => [b.businessId, b])), [businesses]);
  const billingFor = useCallback((c: CrmContact): Billing => {
    if (!c.businessId) return null;
    const subs = subscriptions.filter(s => s.businessId === c.businessId);
    const sub = subs.find(s => ["active", "trialing", "past_due", "unpaid"].includes(s.status)) ?? subs[0];
    const business = businessById.get(c.businessId);
    if (sub) return { status: sub.status, plan: sub.plan, monthly: sub.monthlyAmountUsd, cancelling: sub.cancelAtPeriodEnd, renews: sub.currentPeriodEnd };
    return business ? { status: business.billingStatus, exempt: business.billingExempt } : { status: "not_configured" };
  }, [subscriptions, businessById]);

  const owners = useMemo(() => [...new Set((contacts ?? []).map(c => c.owner).filter(Boolean))].sort(), [contacts]);
  const visible = useMemo(() => (contacts ?? []).filter(c => {
    const q = query.trim().toLowerCase();
    return (!q || [c.name, c.organization, c.email, c.phone, c.website, c.role, ...c.tags].join(" ").toLowerCase().includes(q))
      && (!kindFilter || c.kind === kindFilter) && (!ownerFilter || (ownerFilter === "-" ? !c.owner : c.owner === ownerFilter))
      && (view === "board" || !stageFilter || c.stage === stageFilter);
  }), [contacts, query, kindFilter, ownerFilter, stageFilter, view]);
  const open = contacts?.find(c => c.id === openId) ?? null;

  function replace(next: CrmContact) { setContacts(list => list?.map(c => c.id === next.id ? { ...c, ...next } : c) ?? null); }
  async function guard<T>(id: string, work: () => Promise<T>) {
    setBusy(s => new Set(s).add(id)); setError("");
    try { return await work(); }
    catch (e) {
      setError(e instanceof Error ? e.message : "That did not save.");
      if (e instanceof ApiError && e.status === 409) await load();
      return undefined;
    } finally { setBusy(s => { const n = new Set(s); n.delete(id); return n; }); }
  }
  const patch = (c: CrmContact, changes: Record<string, unknown>) => guard(c.id, async () => {
    const next = await api<CrmContact>(`/api/admin/crm/contacts/${encodeURIComponent(c.id)}`, { method: "PATCH", body: JSON.stringify({ ...changes, etag: c.etag }) });
    replace(next); return next;
  });
  const logActivity = (c: CrmContact, kind: CrmActivityKind, outcome: CrmOutcome | null, body: string) => guard(c.id, async () => {
    const result = await api<{ contact?: CrmContact; stageChanged?: boolean }>(`/api/admin/crm/contacts/${encodeURIComponent(c.id)}/activity`, {
      method: "POST", body: JSON.stringify({ clientId: crypto.randomUUID(), kind, outcome, body, etag: c.etag }),
    });
    if (result.contact) replace(result.contact);
    setNotice(kind === "note" ? "Note saved." : result.stageChanged ? `Outreach logged. ${c.name} moved to ${stageTitle[result.contact?.stage ?? c.stage]}.` : "Outreach logged.");
    return result;
  });

  function askOutreach(contact: CrmContact, moving?: boolean) {
    opener.current = captureReturnFocus();
    return new Promise<{ kind: CrmActivityKind; outcome: CrmOutcome; body: string } | null>(resolve => setPrompt({ mode: "outreach", contact, moving, resolve }));
  }
  function askLost(contact: CrmContact) {
    opener.current = captureReturnFocus();
    return new Promise<string | null>(resolve => setPrompt({ mode: "lost", contact, resolve }));
  }
  function closePrompt() { setPrompt(null); returnFocus(opener.current); }

  /** Asks before logging another outreach inside the cool-down, so nobody contacts the same person twice. */
  async function okToContact(c: CrmContact) {
    if (!contactedRecently(c)) return true;
    return confirm({
      title: `${c.name} was contacted recently`,
      body: <p>{outreachText(c)}. Log another outreach anyway? Contacts are protected for {COOL_DOWN_DAYS} days after an outreach.</p>,
      confirmLabel: "Log anyway", cancelLabel: "Cancel",
    });
  }

  async function startOutreach(c: CrmContact, moving?: boolean) {
    if (!await okToContact(c)) return false;
    const result = await askOutreach(c, moving);
    if (!result) return false;
    return Boolean(await logActivity(c, result.kind, result.outcome, result.body));
  }

  async function move(c: CrmContact, to: CrmStage) {
    if (to === c.stage) return;
    if (to === "contacted" && c.stage === "lead") { await startOutreach(c, true); return; }
    if (to === "lost") { const reason = await askLost(c); if (reason) await patch(c, { stage: "lost", lostReason: reason }); return; }
    if (to === "lead" && c.lastOutreachAt && !await confirm({ title: "Move back to Lead?", body: <p>{c.name} already has outreach logged ({outreachText(c)}).</p>, confirmLabel: "Move to Lead" })) return;
    const next = await patch(c, { stage: to });
    if (next) setNotice(`${c.name} moved to ${stageTitle[to]}.`);
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }), useSensor(KeyboardSensor));
  const nameOf = (id: string | number) => contacts?.find(c => c.id === id)?.name ?? "Contact";
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) => over ? `${nameOf(active.id)} is over ${stageTitle[over.id as CrmStage]}.` : `${nameOf(active.id)} is not over a column.`,
    onDragEnd: ({ active, over }) => over ? `${nameOf(active.id)} dropped in ${stageTitle[over.id as CrmStage]}.` : `${nameOf(active.id)} returned to its column.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };
  function dragEnd(event: DragEndEvent) {
    setDragging(null);
    const c = contacts?.find(x => x.id === event.active.id), to = event.over?.id as CrmStage | undefined;
    if (!c || !to || to === c.stage) return;
    setPlaced(p => ({ ...p, [c.id]: to }));
    void move(c, to).finally(() => setPlaced(p => { const n = { ...p }; delete n[c.id]; return n; }));
  }

  function setViewMode(next: "board" | "list") { setView(next); window.localStorage.setItem(VIEW_KEY, next); }

  const counts = useMemo(() => {
    const all = contacts ?? [];
    return { total: all.length, leads: all.filter(c => c.stage === "lead").length, recent: all.filter(contactedRecently).length, customers: all.filter(c => c.stage === "customer").length };
  }, [contacts]);

  return <div className="crm">
    {summary}
    <section className="card crm-panel" aria-labelledby="crm-title">
      <div className="crm-heading">
        <div><h2 id="crm-title">Outreach</h2><p className="muted">Everyone we reach out to — people and organizations — with who contacted them last and what they pay.</p></div>
        <div className="crm-heading-actions">
          <button type="button" className="secondary" onClick={() => setImporting(true)}><Upload size={16} aria-hidden="true" />Import CSV</button>
          <button type="button" className="primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add contact</button>
        </div>
      </div>
      <dl className="crm-stats">
        <div><dt>Contacts</dt><dd>{counts.total}</dd></div>
        <div><dt>Leads not contacted</dt><dd>{counts.leads}</dd></div>
        <div><dt>Contacted in {COOL_DOWN_DAYS} days</dt><dd>{counts.recent}</dd></div>
        <div><dt>Customers</dt><dd>{counts.customers}</dd></div>
      </dl>
      <div className="crm-toolbar">
        <div className="crm-view-toggle" role="group" aria-label="Outreach view">
          <button type="button" aria-pressed={view === "board"} onClick={() => setViewMode("board")}><LayoutGrid size={15} aria-hidden="true" />Board</button>
          <button type="button" aria-pressed={view === "list"} onClick={() => setViewMode("list")}><List size={15} aria-hidden="true" />List</button>
        </div>
        <label className="crm-search"><Search size={15} aria-hidden="true" /><input type="search" aria-label="Search outreach" placeholder="Search name, email, phone, tag" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <select aria-label="Filter by type" value={kindFilter} onChange={e => setKindFilter(e.target.value)}><option value="">People and organizations</option><option value="person">People</option><option value="organization">Organizations</option></select>
        <select aria-label="Filter by owner" value={ownerFilter} onChange={e => setOwnerFilter(e.target.value)}><option value="">All owners</option><option value="-">No owner</option>{owners.map(o => <option key={o}>{o}</option>)}</select>
        {view === "list" && <select aria-label="Filter by stage" value={stageFilter} onChange={e => setStageFilter(e.target.value)}><option value="">All stages</option>{crmStages.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select>}
        <button type="button" className="crm-icon-button crm-refresh" aria-label="Refresh outreach" onClick={() => void load()}><RefreshCw size={16} aria-hidden="true" /></button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="crm-notice" role="status">{notice}</p>
      {!contacts && !error && <p className="muted" role="status">Loading outreach…</p>}
      {contacts && view === "board" && <DndContext sensors={sensors} onDragStart={(e: DragStartEvent) => setDragging(contacts.find(c => c.id === e.active.id) ?? null)} onDragEnd={dragEnd} onDragCancel={() => setDragging(null)} accessibility={{ announcements }}>
        <div className="crm-board" aria-label="Outreach board">
          {crmStages.map(stage => {
            const items = visible.filter(c => (placed[c.id] ?? c.stage) === stage.id);
            return <Column key={stage.id} id={stage.id} title={stage.title} count={items.length}>
              {items.length ? <ul className="crm-list">{items.map(c => <BoardCard key={c.id} c={c} billing={billingFor(c)} busy={busy.has(c.id)} onOpen={x => { opener.current = captureReturnFocus(); setOpenId(x.id); }} />)}</ul>
                : <p className="crm-empty">{stage.id === "lead" && !contacts.length ? "Add a contact or import a list to start." : "Nobody here"}</p>}
            </Column>;
          })}
        </div>
        <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(.22, 1, .36, 1)" }}>
          {dragging ? <div className="crm-card is-overlay" data-stage={dragging.stage}><CardBody c={dragging} billing={billingFor(dragging)} /></div> : null}
        </DragOverlay>
      </DndContext>}
      {contacts && view === "list" && <div className="admin-table"><table className="office-table crm-table">
        <thead><tr><th scope="col">Name</th><th scope="col">Stage</th><th scope="col">Last contacted</th><th scope="col">Owner</th><th scope="col">Billing</th></tr></thead>
        <tbody>{visible.map(c => <tr key={c.id}>
          <td data-label="Name"><button type="button" className="crm-link" onClick={() => { opener.current = captureReturnFocus(); setOpenId(c.id); }}>{c.name}</button><small className="muted">{[c.kind === "organization" ? "Organization" : c.organization || "Person", c.email].filter(Boolean).join(" · ")}</small></td>
          <td data-label="Stage"><span className="crm-chip" data-stage={c.stage}>{stageTitle[c.stage]}</span></td>
          <td data-label="Last contacted">{outreachText(c)}</td>
          <td data-label="Owner">{c.owner || "—"}</td>
          <td data-label="Billing"><BillingBadge billing={billingFor(c)} />{!c.businessId && "—"}</td>
        </tr>)}
        {!visible.length && <tr><td colSpan={5}>{contacts.length ? "No contacts match these filters." : "No contacts yet."}</td></tr>}</tbody>
      </table></div>}
      {!stripeConnected && <p className="hint">Stripe is not connected for this session, so billing badges use the status stored on each workspace.</p>}
    </section>

    {open && <ContactDialog contact={open} contacts={contacts ?? []} businesses={businesses} billing={billingFor(open)} busy={busy.has(open.id)} stripeConnected={stripeConnected}
      onClose={() => { setOpenId(""); returnFocus(opener.current); }}
      onSave={changes => patch(open, changes)}
      onMove={to => move(open, to)}
      onOutreach={() => startOutreach(open)}
      onNote={body => logActivity(open, "note", null, body)}
      onOpenBusiness={onOpenBusiness}
      onOpenContact={id => setOpenId(id)}
      onDelete={async () => {
        if (!await confirm({ title: `Delete ${open.name}?`, body: <p>The contact and its outreach history are removed from Outreach. This cannot be undone.</p>, confirmLabel: "Delete contact", destructive: true })) return;
        await guard(open.id, async () => {
          await api(`/api/admin/crm/contacts/${encodeURIComponent(open.id)}`, { method: "DELETE" });
          setContacts(list => list?.filter(c => c.id !== open.id) ?? null); setOpenId(""); setNotice("Contact deleted.");
        });
      }} />}

    {adding && <AddContactDialog contacts={contacts ?? []} owners={owners} onClose={() => setAdding(false)}
      onOpenExisting={id => { setAdding(false); setOpenId(id); }}
      onCreated={c => { setContacts(list => [c, ...(list ?? [])]); setAdding(false); setNotice(`${c.name} added to Leads.`); }} />}

    {importing && <ImportDialog onClose={() => setImporting(false)} onDone={message => { setImporting(false); setNotice(message); void load(); }} />}

    {prompt?.mode === "outreach" && <Modal title="Log outreach" subtitle={prompt.contact.name} onClose={() => { prompt.resolve(null); closePrompt(); }}>
      <form className="crm-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault(); const d = new FormData(event.currentTarget);
        prompt.resolve({ kind: String(d.get("kind")) as CrmActivityKind, outcome: String(d.get("outcome")) as CrmOutcome, body: String(d.get("body") ?? "").trim() }); closePrompt();
      }}>
        {prompt.moving && <p className="crm-hint">Logging the outreach moves {prompt.contact.name} to Contacted. A reply, or a meeting where you reached them, moves them on to In conversation.</p>}
        <label>Channel<select name="kind" defaultValue="email"><option value="email">Email</option><option value="call">Call</option><option value="text">Text</option><option value="meeting">Meeting</option></select></label>
        <label>Outcome<select name="outcome" required defaultValue=""><option value="" disabled>Choose an outcome</option>{(Object.keys(crmOutcomeLabels) as CrmOutcome[]).map(o => <option key={o} value={o}>{crmOutcomeLabels[o]}</option>)}</select></label>
        <label>Note (optional)<textarea name="body" rows={3} maxLength={2000} /></label>
        <div className="billing-actions"><button type="button" className="secondary" onClick={() => { prompt.resolve(null); closePrompt(); }}>Cancel</button><button type="submit" className="primary">Save outreach</button></div>
      </form>
    </Modal>}
    {prompt?.mode === "lost" && <Modal title="Not interested" subtitle={prompt.contact.name} onClose={() => { prompt.resolve(null); closePrompt(); }}>
      <form className="crm-form" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); prompt.resolve(String(new FormData(event.currentTarget).get("reason") ?? "").trim() || null); closePrompt(); }}>
        <label>Reason<textarea name="reason" required rows={3} maxLength={500} placeholder="For example: already uses another referral tool" /></label>
        <div className="billing-actions"><button type="button" className="secondary" onClick={() => { prompt.resolve(null); closePrompt(); }}>Cancel</button><button type="submit" className="primary">Move to Not interested</button></div>
      </form>
    </Modal>}
    {confirmDialog}
  </div>;
}

function ContactFields({ draft, set }: { draft: Partial<CrmContact>; set: (changes: Partial<CrmContact>) => void }) {
  const field = (key: keyof CrmContact, label: string, props: Record<string, unknown> = {}) =>
    <label>{label}<input value={String(draft[key] ?? "")} onChange={e => set({ [key]: e.target.value } as Partial<CrmContact>)} {...props} /></label>;
  return <>
    <fieldset className="crm-kind"><legend>Type</legend>
      {(["person", "organization"] as CrmKind[]).map(k => <label key={k}><input type="radio" name="kind" checked={draft.kind === k} onChange={() => set({ kind: k })} />{k === "person" ? "Person" : "Organization"}</label>)}
    </fieldset>
    <div className="crm-grid">
      {field("name", draft.kind === "organization" ? "Organization name" : "Full name", { required: true, maxLength: 160 })}
      {draft.kind === "person" && field("organization", "Organization", { maxLength: 160 })}
      {draft.kind === "person" && field("role", "Role", { maxLength: 120 })}
      {field("email", "Email", { type: "email", maxLength: 254 })}
      {field("phone", "Phone", { type: "tel", maxLength: 40 })}
      {draft.kind === "organization" && field("website", "Website", { maxLength: 200, placeholder: "example.com" })}
      {field("owner", "Owner", { maxLength: 120, placeholder: "Who is working this contact" })}
      <label>Tags<input value={(draft.tags ?? []).join(", ")} onChange={e => set({ tags: e.target.value.split(",").map(t => t.trimStart()) })} placeholder="dental, chicago" /></label>
    </div>
    <label>Notes<textarea rows={3} maxLength={2000} value={draft.notes ?? ""} onChange={e => set({ notes: e.target.value })} /></label>
  </>;
}

function DuplicateWarning({ matches, onOpen }: { matches: CrmContact[]; onOpen: (id: string) => void }) {
  if (!matches.length) return null;
  return <div className="crm-duplicate" role="alert">
    <strong>Already in Outreach</strong>
    <ul>{matches.slice(0, 3).map(m => <li key={m.id}><button type="button" className="crm-link" onClick={() => onOpen(m.id)}>{m.name}</button> · {stageTitle[m.stage]} · {outreachText(m)}</li>)}</ul>
  </div>;
}

function AddContactDialog({ contacts, owners, onClose, onCreated, onOpenExisting }: { contacts: CrmContact[]; owners: string[]; onClose: () => void; onCreated: (c: CrmContact) => void; onOpenExisting: (id: string) => void }) {
  const [draft, setDraft] = useState<Partial<CrmContact>>({ kind: "person", tags: [] });
  const [error, setError] = useState(""), [saving, setSaving] = useState(false);
  const matches = crmMatches(draft, contacts);
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      onCreated(await api<CrmContact>("/api/admin/crm/contacts", { method: "POST", body: JSON.stringify({ ...draft, tags: (draft.tags ?? []).map(t => t.trim()).filter(Boolean) }) }));
    } catch (e) {
      if (e instanceof ApiError && e.duplicateId) { onOpenExisting(e.duplicateId); return; }
      setError(e instanceof Error ? e.message : "The contact was not added.");
    } finally { setSaving(false); }
  }
  return <Modal title="Add contact" subtitle="New contacts start in Lead." onClose={onClose} wide>
    <form className="crm-form" onSubmit={submit}>
      <ContactFields draft={draft} set={c => setDraft(d => ({ ...d, ...c }))} />
      <datalist id="crm-owners">{owners.map(o => <option key={o} value={o} />)}</datalist>
      <DuplicateWarning matches={matches} onOpen={onOpenExisting} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="billing-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="submit" className="primary" disabled={saving || matches.length > 0}>{saving ? "Adding…" : "Add contact"}</button></div>
    </form>
  </Modal>;
}

function ImportDialog({ onClose, onDone }: { onClose: () => void; onDone: (message: string) => void }) {
  const [rows, setRows] = useState<ReturnType<typeof parseCrmCsv>>([]);
  const [error, setError] = useState(""), [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const result = await api<{ created: number; duplicates: string[]; invalid: string[] }>("/api/admin/crm/import", { method: "POST", body: JSON.stringify({ contacts: rows }) });
      onDone(`Imported ${result.created}. Skipped ${result.duplicates.length} already in Outreach${result.invalid.length ? ` and ${result.invalid.length} with invalid details` : ""}.`);
    } catch (e) { setError(e instanceof Error ? e.message : "The import failed."); }
    finally { setSaving(false); }
  }
  return <Modal title="Import contacts" subtitle="Anyone already in Outreach is skipped." onClose={onClose}>
    <form className="crm-form" onSubmit={submit}>
      <p className="crm-hint">Use a CSV with a header row. Columns: name, type (person or organization), organization, role, email, phone, website, owner, tags (separated by ;), notes.</p>
      <label>CSV file<input type="file" accept=".csv,text/csv" onChange={async e => {
        const file = e.target.files?.[0]; setError("");
        if (!file) return setRows([]);
        if (file.size > 1_000_000) { setRows([]); return setError("Choose a file under 1 MB."); }
        const parsed = parseCrmCsv(await file.text());
        if (parsed.length > 500) { setRows([]); return setError("Import up to 500 contacts at a time."); }
        setRows(parsed);
        if (!parsed.length) setError("No rows with a name were found.");
      }} /></label>
      {rows.length > 0 && <p>{rows.length} contact{rows.length === 1 ? "" : "s"} ready: {rows.slice(0, 3).map(r => r.name).join(", ")}{rows.length > 3 ? "…" : ""}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="billing-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="submit" className="primary" disabled={!rows.length || saving}>{saving ? "Importing…" : "Import"}</button></div>
    </form>
  </Modal>;
}

function ContactDialog({ contact, contacts, businesses, billing, busy, stripeConnected, onClose, onSave, onMove, onOutreach, onNote, onOpenBusiness, onOpenContact, onDelete }: {
  contact: CrmContact; contacts: CrmContact[]; businesses: OutreachBusiness[]; billing: Billing; busy: boolean; stripeConnected: boolean;
  onClose: () => void; onSave: (changes: Record<string, unknown>) => Promise<CrmContact | undefined>; onMove: (to: CrmStage) => Promise<void>;
  onOutreach: () => Promise<boolean>; onNote: (body: string) => Promise<unknown>; onOpenBusiness: (id: string) => void; onOpenContact: (id: string) => void; onDelete: () => void;
}) {
  const [activity, setActivity] = useState<CrmActivity[] | null>(null);
  const [editing, setEditing] = useState(false), [draft, setDraft] = useState<Partial<CrmContact>>(contact);
  const [note, setNote] = useState(""), [tab, setTab] = useState<"all" | "contact" | "history">("all");
  const loadActivity = useCallback(() => {
    api<{ activity: CrmActivity[] }>(`/api/admin/crm/contacts/${encodeURIComponent(contact.id)}/activity`).then(r => setActivity(r.activity)).catch(() => setActivity([]));
  }, [contact.id]);
  useEffect(() => { loadActivity(); }, [loadActivity, contact.lastOutreachAt, contact.stage]);
  useEffect(() => { if (!editing) setDraft(contact); }, [contact, editing]);
  const matches = editing ? crmMatches(draft, contacts, contact.id) : [];
  const business = contact.businessId ? businesses.find(b => b.businessId === contact.businessId) : undefined;
  const suggested = !contact.businessId && contact.suggestedBusinessId ? businesses.find(b => b.businessId === contact.suggestedBusinessId) : undefined;
  const shown = (activity ?? []).filter(a => tab === "all" || (tab === "contact" ? !["stage", "system"].includes(a.kind) : ["stage", "system"].includes(a.kind)));

  return <Modal title={contact.name} subtitle={[contact.kind === "organization" ? "Organization" : contact.role || "Person", contact.kind === "person" && contact.organization, crmSourceLabels[contact.source]].filter(Boolean).join(" · ")} onClose={onClose} wide>
    <div className="crm-detail">
      <div className="crm-detail-main">
        <div className="crm-detail-actions">
          <label className="crm-stage-select">Stage<select value={contact.stage} disabled={busy} onChange={e => void onMove(e.target.value as CrmStage)}>{crmStages.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
          <button type="button" className="primary" disabled={busy} onClick={() => void onOutreach()}>Log outreach</button>
          <button type="button" className="secondary" disabled={busy} onClick={() => setEditing(!editing)}>{editing ? "Cancel edit" : "Edit details"}</button>
        </div>
        {contact.stage === "lost" && contact.lostReason && <p className="crm-hint">Not interested: {contact.lostReason}</p>}
        {contactedRecently(contact) && contact.stage !== "customer" && <p className="crm-hint" data-tone="recent">Contacted {relativeTime(contact.lastOutreachAt)}{contact.lastOutreachBy ? ` by ${contact.lastOutreachBy}` : ""}. Check before reaching out again.</p>}

        {editing ? <form className="crm-form" onSubmit={async (event: FormEvent) => {
          event.preventDefault();
          const saved = await onSave({ name: draft.name, organization: draft.organization ?? "", role: draft.role ?? "", email: draft.email ?? "", phone: draft.phone ?? "", website: draft.website ?? "", owner: draft.owner ?? "", notes: draft.notes ?? "", tags: (draft.tags ?? []).map(t => t.trim()).filter(Boolean) });
          if (saved) setEditing(false);
        }}>
          <ContactFields draft={draft} set={c => setDraft(d => ({ ...d, ...c, kind: contact.kind }))} />
          <DuplicateWarning matches={matches} onOpen={onOpenContact} />
          <div className="billing-actions"><button type="submit" className="primary" disabled={busy || matches.length > 0}>Save details</button></div>
        </form> : <dl className="crm-facts">
          {contact.email && <div><dt>Email</dt><dd><a href={`mailto:${contact.email}`}>{contact.email}</a></dd></div>}
          {contact.phone && <div><dt>Phone</dt><dd><a href={`tel:${contact.phone}`}>{contact.phone}</a> · <a href={`sms:${contact.phone}`}>Text</a></dd></div>}
          {contact.website && <div><dt>Website</dt><dd><a href={contact.website.includes("://") ? contact.website : `https://${contact.website}`} target="_blank" rel="noreferrer noopener">{contact.website}</a></dd></div>}
          <div><dt>Owner</dt><dd>{contact.owner || "No owner"}</dd></div>
          <div><dt>Last contacted</dt><dd>{outreachText(contact)}</dd></div>
          {contact.tags.length > 0 && <div><dt>Tags</dt><dd>{contact.tags.join(", ")}</dd></div>}
          {contact.notes && <div className="crm-notes"><dt>Notes</dt><dd>{contact.notes}</dd></div>}
        </dl>}

        <section className="crm-timeline-wrap" aria-labelledby={`crm-tl-${contact.id}`}>
          <div className="crm-timeline-head"><h3 id={`crm-tl-${contact.id}`}>Activity</h3>
            <div className="crm-view-toggle" role="group" aria-label="Activity filter">{(["all", "contact", "history"] as const).map(t => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t === "all" ? "All" : t === "contact" ? "Contact log" : "History"}</button>)}</div>
          </div>
          <form className="crm-note" onSubmit={async (event: FormEvent) => { event.preventDefault(); if (!note.trim()) return; if (await onNote(note.trim())) { setNote(""); loadActivity(); } }}>
            <label className="sr-only" htmlFor={`crm-note-${contact.id}`}>Add a note</label>
            <textarea id={`crm-note-${contact.id}`} rows={2} maxLength={2000} placeholder="Add a note" value={note} onChange={e => setNote(e.target.value)} />
            <button type="submit" className="secondary" disabled={busy || !note.trim()}>Add note</button>
          </form>
          {activity === null ? <p className="muted">Loading activity…</p> : shown.length ? <ol className="crm-timeline">{shown.map(a => <li key={a.id} data-kind={a.kind}>
            <small>{new Date(a.occurredAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}{a.actor ? ` · ${a.actor}` : ""}</small>
            <p><b>{crmActivityLabels[a.kind] ?? a.kind}</b>{a.outcome ? ` · ${crmOutcomeLabels[a.outcome]}` : ""}</p>
            {a.body && <p>{a.body}</p>}
          </li>)}</ol> : <p className="muted">No activity yet.</p>}
        </section>
      </div>

      <aside className="crm-detail-side" aria-label="Workspace and billing">
        <h3>Workspace and billing</h3>
        {business ? <>
          <p><button type="button" className="crm-link" onClick={() => onOpenBusiness(business.businessId)}>{business.name}</button></p>
          <BillingBadge billing={billing} />
          {billing && <dl className="crm-facts">
            {billing.plan && <div><dt>Plan</dt><dd>{billing.plan}</dd></div>}
            {typeof billing.monthly === "number" && <div><dt>Monthly</dt><dd>{usd(billing.monthly)}</dd></div>}
            {billing.renews && <div><dt>{billing.cancelling ? "Ends" : "Renews"}</dt><dd>{new Date(billing.renews * 1000).toLocaleDateString("en-US", { dateStyle: "medium" })}</dd></div>}
            {billing.cancelling && <div><dt>Status</dt><dd>Cancels at period end</dd></div>}
          </dl>}
          <p className="muted crm-small">{stripeConnected ? "From Stripe. A paying workspace moves this contact to Customer." : "From the workspace record."}</p>
          <button type="button" className="secondary" disabled={busy} onClick={() => void onSave({ businessId: "" })}>Unlink workspace</button>
        </> : <>
          <p className="muted">Link the workspace this contact signed up as to see their subscription here.</p>
          {suggested && <p className="crm-hint">Possible match: <b>{suggested.name}</b> <button type="button" className="secondary" disabled={busy} onClick={() => void onSave({ businessId: suggested.businessId })}>Link</button></p>}
          <label>Workspace<select value="" disabled={busy} onChange={e => { if (e.target.value) void onSave({ businessId: e.target.value }); }}>
            <option value="">Choose a workspace</option>{businesses.map(b => <option key={b.businessId} value={b.businessId}>{b.name}</option>)}
          </select></label>
        </>}
        <hr />
        <p className="muted crm-small">Added {new Date(contact.createdAt).toLocaleDateString("en-US", { dateStyle: "medium" })} · {crmSourceLabels[contact.source]}</p>
        <p className="muted crm-small">Keep health information in referrals, not here.</p>
        <button type="button" className="crm-danger" disabled={busy} onClick={onDelete}>Delete contact</button>
      </aside>
    </div>
  </Modal>;
}
