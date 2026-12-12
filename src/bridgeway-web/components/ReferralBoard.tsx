"use client";
import { useMemo, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent, type Announcements } from "@dnd-kit/core";
import { boardColumnOf, boardColumns, contactKindLabels, contactOutcomeLabels, type BoardColumnId, type ContactKind, type ContactOutcome, type Referral } from "../lib/api";
import { isOverdue } from "../lib/follow-up";
import { Clock3, Mail, MessageSquare, Phone } from "lucide-react";

const RESOLVED_WINDOW_DAYS = 30;

export function referralDisplayName(r: Referral) {
  return [r.firstName, r.lastName].filter(Boolean).join(" ") || r.name;
}

/** The latest outreach did not reach the person, and nobody has reached them since. */
export function waitingOnReply(r: Referral) {
  if (boardColumnOf(r.status) === "completed" || !r.lastOutreachAt || !r.lastOutreachOutcome) return false;
  return r.lastOutreachOutcome !== "reached";
}

function relativeTime(value: string) {
  const minutes = Math.round((Date.now() - Date.parse(value)) / 60000);
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days}d ago` : new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function lastOutreachText(r: Referral) {
  if (!r.lastOutreachAt || !r.lastOutreachKind) return "No outreach logged";
  const kind = contactKindLabels[r.lastOutreachKind as ContactKind] ?? r.lastOutreachKind;
  const outcome = r.lastOutreachOutcome ? contactOutcomeLabels[r.lastOutreachOutcome as ContactOutcome] : "";
  return [`${kind} ${relativeTime(r.lastOutreachAt)}`, outcome].filter(Boolean).join(" · ");
}

function initials(name?: string) {
  if (!name) return "?";
  const words = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
}

function CardBody({ r }: { r: Referral }) {
  const overdue = isOverdue(r), waiting = waitingOnReply(r);
  const OutreachIcon = r.lastOutreachKind === "text" ? MessageSquare : r.lastOutreachKind === "email" ? Mail : r.lastOutreachKind === "call" ? Phone : Clock3;
  return <>
    <span className="bw-board-card-top">
      <span className="bw-board-card-name">{referralDisplayName(r)}</span>
      <span className="staff-badge" data-referral-status={r.status}>{r.status}</span>
    </span>
    <small className="bw-board-card-source">{[r.partnerName || "Direct request", r.serviceType].filter(Boolean).join(" · ")}</small>
    {(waiting || overdue) && <span className="bw-board-card-chips">
      {overdue && <span className="staff-badge is-overdue">Overdue</span>}
      {waiting && <span className="staff-badge bw-board-waiting">Waiting on reply</span>}
    </span>}
    <span className="bw-board-card-foot">
      <span className="bw-board-card-outreach"><OutreachIcon size={14} aria-hidden="true" />{lastOutreachText(r)}</span>
      <span className="bw-board-avatar" title={r.ownerName || "Unassigned"} aria-label={r.ownerName ? `Assigned to ${r.ownerName}` : "Unassigned"}>{initials(r.ownerName)}</span>
    </span>
  </>;
}

function BoardCard({ r, disabled, onOpen }: { r: Referral; disabled: boolean; onOpen: (r: Referral, trigger: HTMLButtonElement) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: r.id, disabled });
  return <li className="bw-board-item">
    <button ref={setNodeRef} type="button" className={`bw-board-card${isDragging ? " is-dragging" : ""}`}
      data-column={boardColumnOf(r.status)} aria-haspopup="dialog" aria-busy={disabled || undefined}
      {...attributes} {...listeners}
      aria-roledescription="Draggable referral" aria-label={`${referralDisplayName(r)}, ${r.status}. Press space to move, enter to open.`}
      onClick={event => onOpen(r, event.currentTarget)}
      onKeyDown={event => {
        if (event.key === "Enter") { event.preventDefault(); onOpen(r, event.currentTarget); return; }
        listeners?.onKeyDown?.(event);
      }}>
      <CardBody r={r} />
    </button>
  </li>;
}

function BoardColumn({ id, title, count, children, footer }: { id: BoardColumnId; title: string; count: number; children: React.ReactNode; footer?: React.ReactNode }) {
  const { setNodeRef, isOver, active } = useDroppable({ id });
  return <section ref={setNodeRef} className={`bw-board-column${isOver ? " is-over" : ""}${active ? " is-dragging" : ""}`} data-column={id} aria-labelledby={`board-${id}`}>
    <header className="bw-board-column-head">
      <h2 id={`board-${id}`}><span className="bw-board-dot" aria-hidden="true" />{title}</h2>
      <span className="bw-board-count" aria-label={`${count} referrals`}>{count}</span>
    </header>
    {children}
    {footer}
  </section>;
}

export default function ReferralBoard({ referrals, pending, onOpen, onMove, onViewAll, emptyText }: {
  referrals: Referral[];
  pending: Set<string>;
  onOpen: (r: Referral, trigger: HTMLButtonElement) => void;
  /** Resolves once the move is saved or abandoned; the card returns to its column if nothing changed. */
  onMove: (r: Referral, to: BoardColumnId) => Promise<void>;
  onViewAll: () => void;
  emptyText: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const [dragging, setDragging] = useState<Referral | null>(null);
  // Cards land in their new column at once; the override clears when the save settles.
  const [placed, setPlaced] = useState<Record<string, BoardColumnId>>({});
  const cutoff = Date.now() - RESOLVED_WINDOW_DAYS * 86400000;
  const grouped = useMemo(() => {
    const groups: Record<BoardColumnId, Referral[]> = { todo: [], progress: [], completed: [] };
    let hidden = 0;
    for (const r of referrals) {
      const column = placed[r.id] ?? boardColumnOf(r.status);
      if (column === "completed" && !placed[r.id] && Date.parse(r.resolvedAt || r.updatedAt || r.createdAt) < cutoff) { hidden++; continue; }
      groups[column].push(r);
    }
    return { groups, hidden };
  }, [referrals, placed, cutoff]);
  const titles = Object.fromEntries(boardColumns.map(c => [c.id, c.title])) as Record<string, string>;
  const name = (id: string | number) => { const r = referrals.find(x => x.id === id); return r ? referralDisplayName(r) : "Referral"; };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
    onDragOver: ({ active, over }) => over ? `${name(active.id)} is over ${titles[over.id]}.` : `${name(active.id)} is not over a column.`,
    onDragEnd: ({ active, over }) => over ? `${name(active.id)} dropped in ${titles[over.id]}.` : `${name(active.id)} returned to its column.`,
    onDragCancel: ({ active }) => `Moving ${name(active.id)} was cancelled.`,
  };

  function start(event: DragStartEvent) { setDragging(referrals.find(r => r.id === event.active.id) ?? null); }
  function end(event: DragEndEvent) {
    setDragging(null);
    const r = referrals.find(x => x.id === event.active.id), to = event.over?.id as BoardColumnId | undefined;
    if (!r || !to || to === boardColumnOf(r.status)) return;
    setPlaced(current => ({ ...current, [r.id]: to }));
    void onMove(r, to).finally(() => setPlaced(current => { const next = { ...current }; delete next[r.id]; return next; }));
  }

  return <DndContext sensors={sensors} onDragStart={start} onDragEnd={end} onDragCancel={() => setDragging(null)} accessibility={{ announcements }}>
    <div className="bw-board" aria-label="Referral board">
      {boardColumns.map(column => {
        const items = grouped.groups[column.id];
        return <BoardColumn key={column.id} id={column.id} title={column.title} count={items.length}
          footer={column.id === "completed" && grouped.hidden > 0 ? <button type="button" className="staff-inbox-text-button bw-board-view-all" onClick={onViewAll}>View all ({grouped.hidden} older)</button> : undefined}>
          {items.length ? <ul className="bw-board-list">{items.map(r => <BoardCard key={r.id} r={r} disabled={pending.has(r.id)} onOpen={onOpen} />)}</ul>
            : <p className="bw-board-empty">{column.id === "todo" ? emptyText : "No referrals"}</p>}
        </BoardColumn>;
      })}
    </div>
    <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(.22, 1, .36, 1)" }}>
      {dragging ? <div className="bw-board-card is-overlay" data-column={boardColumnOf(dragging.status)}><CardBody r={dragging} /></div> : null}
    </DragOverlay>
  </DndContext>;
}
