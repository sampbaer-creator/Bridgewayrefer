"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Clock3 } from "lucide-react";
import { api } from "../lib/api";
import SalesInbox, { day, SalesBadge, SalesPanel } from "./SalesInbox";

type Request = { id: string; etag: string; contacted: boolean; name: string; email: string; businessName: string; phone?: string | null; notes?: string | null; nfcCardQuantity?: number | null; createdAt: string };
type Change = Partial<Pick<Request, "contacted" | "name" | "businessName" | "email" | "phone" | "notes">>;

const columns = [
  { id: "todo", title: "New", empty: "No new requests." },
  { id: "completed", title: "Contacted", empty: "No one contacted yet." },
] as const;
const columnOf = (r: Request) => r.contacted ? "completed" : "todo";
const statusLabel = (status: string) => status === "completed" ? "Contacted" : "New";

function RequestPanel({ request: r, busy, error, viewOnly, onSave, onClose }: { request: Request; busy: boolean; error: string; viewOnly: boolean; onSave: (change: Change) => Promise<boolean>; onClose: () => void }) {
  const [editing, setEditing] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget), text = (key: string) => String(values.get(key) ?? "");
    if (await onSave({ name: text("name"), businessName: text("businessName"), email: text("email"), phone: text("phone"), notes: text("notes") })) setEditing(false);
  }
  return <SalesPanel title={r.businessName} subtitle={r.name} onClose={onClose}>
    <p className="sales-next-step"><SalesBadge column={columnOf(r)}>{statusLabel(columnOf(r))}</SalesBadge> {r.contacted ? "Someone has been in touch." : "Call or email them."}</p>
    {error && <p className="error-message" role="alert">{error}</p>}
    {editing ? <form className="sales-edit" onSubmit={submit}>
      <label>Business<input name="businessName" defaultValue={r.businessName} maxLength={120} required autoFocus /></label>
      <label>Name<input name="name" defaultValue={r.name} maxLength={120} required /></label>
      <label>Email<input name="email" type="email" defaultValue={r.email} maxLength={254} required /></label>
      <label>Phone<input name="phone" type="tel" defaultValue={r.phone ?? ""} maxLength={40} /></label>
      <label>Notes<textarea name="notes" defaultValue={r.notes ?? ""} maxLength={1000} rows={4} /></label>
      <div className="billing-actions"><button className="primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        <button type="button" className="secondary" disabled={busy} onClick={() => setEditing(false)}>Cancel</button></div>
    </form> : <>
      <dl className="sales-facts">
        <div><dt>Email</dt><dd><a href={`mailto:${encodeURIComponent(r.email)}`}>{r.email}</a></dd></div>
        <div><dt>Phone</dt><dd>{r.phone ? <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}>{r.phone}</a> : "Not given"}</dd></div>
        {r.nfcCardQuantity && <div><dt>Cards</dt><dd>{r.nfcCardQuantity}</dd></div>}
        <div><dt>Notes</dt><dd className="sales-notes">{r.notes || "None"}</dd></div>
        <div><dt>Received</dt><dd>{new Date(r.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</dd></div>
      </dl>
      <div className="billing-actions sales-request-actions">
        <button type="button" className={r.contacted ? "secondary" : "primary"} disabled={viewOnly || busy} onClick={() => void onSave({ contacted: !r.contacted })}>{r.contacted ? "Move back to New" : "Mark contacted"}</button>
        <button type="button" className="secondary" disabled={viewOnly || busy} onClick={() => setEditing(true)}>Edit details</button>
      </div>
    </>}
  </SalesPanel>;
}

/** Everyone who filled out the Request a walkthrough form. Salespeople share this list. */
export default function SalesRequests({ viewOnly }: { viewOnly: boolean }) {
  const [requests, setRequests] = useState<Request[] | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { setRequests((await api<{ requests: Request[] }>("/api/sales/requests")).requests); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load the requests."); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function save(request: Request, change: Change) {
    setBusy(true); setError("");
    try {
      const saved = await api<Request>(`/api/sales/requests/${request.id}`, { method: "PATCH", body: JSON.stringify({ ...change, etag: request.etag }) });
      setRequests(rows => rows?.map(row => row.id === saved.id ? saved : row) ?? null);
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save the change."); return false; }
    finally { setBusy(false); }
  }
  return <SalesInbox title="Requests" description="Everyone who asked for a walkthrough on the website, newest first." noun="requests"
    items={requests} error={error} onLoad={load} onOpen={() => setError("")} id={r => r.id} status={columnOf} statusLabel={statusLabel} text={r => [r.name, r.businessName, r.email, r.phone]}
    columns={columns} columnOf={columnOf} empty="No requests yet. They show up here when someone fills out the form on the website."
    card={r => ({ name: r.businessName, source: r.name, badge: <SalesBadge column={columnOf(r)}>{statusLabel(columnOf(r))}</SalesBadge>,
      foot: <>{r.contacted ? <Check size={14} aria-hidden="true" /> : <Clock3 size={14} aria-hidden="true" />}Received {day(r.createdAt)}</> })}
    headers={["Business", "Contact", "Phone", "Status", "Received"]}
    cells={r => [<>{r.name}<br /><small>{r.email}</small></>, r.phone || "—", <SalesBadge key="s" column={columnOf(r)}>{statusLabel(columnOf(r))}</SalesBadge>, day(r.createdAt)]}
    panel={(r, onClose) => <RequestPanel request={r} busy={busy} error={error} viewOnly={viewOnly} onSave={change => save(r, change)} onClose={onClose} />} />;
}
