import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Anomaly = { id: string; recordedAt: string; eventType: string; reason: string; liveMode: boolean | null };

const reasons: Record<string, string> = {
  "event-mode-mismatch": "Stripe event belongs to a different billing mode",
  "missing-subscription": "No subscription reference was supplied",
  "unverified-subscription-scope": "Subscription workspace or mode could not be verified",
  "missing-customer": "No customer reference was supplied",
  "customer-scope-mismatch": "Stripe customer could not be matched to a workspace",
  "unexpected-replacement-subscription": "Replacement subscription was unexpected",
  "unverified-replacement-checkout": "Replacement checkout could not be verified",
};

export default function BillingAnomalies() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Anomaly[] | null>(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    api<{ anomalies: Anomaly[] }>("/api/admin/billing-anomalies", { signal: controller.signal })
      .then(result => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(result.anomalies)) { setError(true); return; }
        setRows(result.anomalies);
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [open, revision]);

  return <details className="card" onToggle={event => {
    setOpen(event.currentTarget.open);
    if (!event.currentTarget.open) { setRows(null); setError(false); }
  }}>
    <summary>Stripe events needing review</summary>
    {open && <>
      <p>Latest 25 recorded events that could not be applied automatically.</p>
      {error ? <p role="alert">Billing events are unavailable.{" "}
        <button className="secondary" onClick={() => { setError(false); setRows(null); setRevision(value => value + 1); }}>Retry</button></p>
        : rows === null ? <p role="status">Loading billing events?</p>
        : rows.length === 0 ? <p role="status">No unapplied events were recorded.</p>
        : <div className="table-scroll"><table className="office-table">
          <thead><tr><th scope="col">Recorded (MT)</th><th scope="col">Event</th><th scope="col">Mode</th><th scope="col">Reason</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.id}>
            <td><time dateTime={row.recordedAt}>{new Date(row.recordedAt).toLocaleString("en-US", {
              timeZone: "America/Denver", dateStyle: "medium", timeStyle: "short",
            })}</time></td>
            <td>{row.eventType}</td>
            <td>{row.liveMode === true ? "Live" : row.liveMode === false ? "Test" : "Unavailable"}</td>
            <td>{reasons[row.reason] ?? "Manual review needed"}</td>
          </tr>)}</tbody>
        </table></div>}
    </>}
  </details>;
}
