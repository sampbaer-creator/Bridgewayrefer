"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotionPreference } from "../lib/reduced-motion";
import { closeSidePanel, outsideSidePanel } from "../lib/side-panel";

export const day = (value: string) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function SalesHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <header className="v3-section-heading sales-heading"><div><h1 id="sales-section-title" tabIndex={-1}>{title}</h1><p>{description}</p></div>{action}</header>;
}
export function SalesBadge({ column, children }: { column: string; children: ReactNode }) {
  return <span className="staff-badge sales-badge" data-column={column}>{children}</span>;
}

/** The details that slide in from the side. Closes with its button, Escape or a click outside. */
export function SalesPanel({ title, subtitle, onClose, children }: { title: string; subtitle?: ReactNode; onClose: () => void; children: ReactNode }) {
  const reducedMotion = useReducedMotionPreference(), pressedOutside = useRef(false);
  return <dialog className="card referral-detail-panel sales-panel" aria-labelledby="sales-panel-title"
    ref={node => { if (node && !node.open) node.showModal(); }} onClose={onClose}
    onCancel={event => { event.preventDefault(); closeSidePanel(event.currentTarget, reducedMotion); }}
    // The press must also start outside, so dragging to select text in the panel does not close it.
    onMouseDown={event => { pressedOutside.current = outsideSidePanel(event); }}
    onClick={event => { if (pressedOutside.current && outsideSidePanel(event)) closeSidePanel(event.currentTarget, reducedMotion); }}>
    <header className="referral-panel-heading">
      <div><h2 id="sales-panel-title">{title}</h2>{subtitle && <p className="workbench-referral-source">{subtitle}</p>}</div>
      <button autoFocus className="secondary" type="button" onClick={event => closeSidePanel(event.currentTarget.closest("dialog"), reducedMotion)}>Close details</button>
    </header>
    {children}
  </dialog>;
}

const viewKey = "bridgeway:sales-view";
type Card = { name: string; source: string; badge: ReactNode; foot: ReactNode };

/** A board or list with search, a status filter and a details panel. Used for customers and walkthrough requests. */
export default function SalesInbox<T>({ title, description, action, noun, items, error, onLoad, onOpen, id, status, statusLabel, text, columns, columnOf, card, headers, cells, empty, panel }: {
  title: string; description: string; action?: ReactNode;
  /** Plural, lowercase: "customers". */
  noun: string;
  items: T[] | null; error: string; onLoad: () => Promise<void>; onOpen?: () => void;
  id: (item: T) => string; status: (item: T) => string; statusLabel: (status: string) => string; text: (item: T) => (string | undefined | null)[];
  columns: readonly { id: string; title: string; empty: string }[]; columnOf: (item: T) => string;
  card: (item: T) => Card;
  /** The list's columns after the name. `cells` returns one cell for each. */
  headers: [name: string, ...rest: string[]]; cells: (item: T) => ReactNode[];
  empty: string; panel: (item: T, onClose: () => void) => ReactNode;
}) {
  const [view, setView] = useState<"board" | "list">("board"), [query, setQuery] = useState(""), [filter, setFilter] = useState("");
  const [openId, setOpenId] = useState(""), [origin, setOrigin] = useState("50%"), [refreshing, setRefreshing] = useState(false);
  const trigger = useRef<string>("");
  useEffect(() => { try { if (localStorage.getItem(viewKey) === "list") setView("list"); } catch { /* Storage is optional. */ } }, []);
  function chooseView(next: "board" | "list") { setView(next); try { localStorage.setItem(viewKey, next); } catch { /* Storage is optional. */ } }
  function open(item: T, element: HTMLElement) {
    const box = element.getBoundingClientRect();
    trigger.current = id(item); setOrigin(`${box.top + box.height / 2}px`); onOpen?.(); setOpenId(id(item));
  }
  function close() {
    setOpenId("");
    // Found again by its item, because a card that changed column was drawn anew.
    document.querySelector<HTMLElement>(`#inbox [data-item="${CSS.escape(trigger.current)}"]`)?.focus({ preventScroll: true });
  }

  const search = query.trim().toLowerCase();
  const shown = (items ?? []).filter(item => (!filter || status(item) === filter) && (!search || text(item).some(value => value?.toLowerCase().includes(search))));
  const statuses = [...new Set((items ?? []).map(status))];
  const active = items?.find(item => id(item) === openId);
  const capital = noun[0].toUpperCase() + noun.slice(1);

  return <>
    {!active && error && <p className="error-message" role="alert">{error}</p>}
    {/* The board and filters take their styles from the staff referral inbox, which are scoped to this id. */}
    <section className="inbox-section" id="inbox" aria-labelledby="sales-section-title">
      <SalesHeading title={title} description={description} action={action} />
      <div className="v3-screen-panel v3-referral-panel">
        <div className="staff-inbox-controls">
          <label className="staff-inbox-search"><span className="sr-only">Search {noun}</span>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} maxLength={120} placeholder={`Search ${noun}`} /></label>
          <select aria-label="Filter by status" value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="">All statuses</option>{statuses.map(value => <option key={value} value={value}>{statusLabel(value)}</option>)}
          </select>
        </div>
        <div className="v3-inbox-secondary">
          <div className="staff-inbox-views bw-view-toggle" role="group" aria-label={`${capital} view`}>
            {([["board", "Board"], ["list", "List"]] as const).map(([value, name]) => <button key={value} type="button" className="staff-inbox-text-button" aria-pressed={view === value} onClick={() => chooseView(value)}>{name}</button>)}
          </div>
          <button className="secondary v3-inbox-refresh" type="button" disabled={refreshing} onClick={() => { setRefreshing(true); void onLoad().finally(() => setRefreshing(false)); }}>{refreshing ? "Refreshing…" : "Refresh"}</button>
        </div>
        {!items ? !error && <p className="empty" role="status">Loading {noun}…</p>
          : !shown.length ? <p className="empty" role="status">{items.length ? `No ${noun} match.` : empty}</p>
          : view === "board" ? <div className="bw-board" role="group" aria-label={`${capital} board`} data-columns={columns.length}>{columns.map(column => {
            const cards = shown.filter(item => columnOf(item) === column.id);
            return <section key={column.id} className="bw-board-column" data-column={column.id} aria-labelledby={`sales-${column.id}`}>
              <header className="bw-board-column-head"><h2 id={`sales-${column.id}`}><span className="bw-board-dot" aria-hidden="true" />{column.title}</h2>
                <span className="bw-board-count"><span className="sr-only">{capital}: </span>{cards.length}</span></header>
              {cards.length ? <ul className="bw-board-list">{cards.map(item => { const c = card(item); return <li key={id(item)} className="bw-board-item">
                <button type="button" className="bw-board-card" data-item={id(item)} aria-haspopup="dialog" onClick={event => open(item, event.currentTarget)}>
                  <span className="bw-board-card-top"><span className="bw-board-card-name">{c.name}</span>{c.badge}</span>
                  <small className="bw-board-card-source">{c.source}</small>
                  <span className="bw-board-card-foot"><span className="bw-board-card-outreach">{c.foot}</span></span>
                </button></li>; })}</ul> : <p className="bw-board-empty">{column.empty}</p>}
            </section>;
          })}</div>
          : <div className="staff-referral-table-wrap"><table className="staff-referral-table sales-table"><thead><tr>{headers.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead><tbody>
            {shown.map(item => <tr key={id(item)} className="staff-referral-primary-row">
              <th scope="row"><span className="staff-referral-name"><button type="button" className="staff-inline-detail-toggle" data-item={id(item)} aria-haspopup="dialog" onClick={event => open(item, event.currentTarget)}>{card(item).name}</button></span></th>
              {cells(item).map((cell, index) => <td key={headers[index + 1]} data-label={headers[index + 1]}>{cell}</td>)}
            </tr>)}
          </tbody></table></div>}
      </div>
    </section>
    {active && <div key={openId} style={{ display: "contents", "--bw-detail-origin": origin } as CSSProperties}>{panel(active, close)}</div>}
  </>;
}
