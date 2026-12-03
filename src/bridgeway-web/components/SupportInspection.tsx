import { useEffect, useState, type FormEvent } from "react";
import { api } from "../lib/api";

type Receipt = { receivedDate: string | null; status: string };

export default function SupportInspection({ businessId }: { businessId: string }) {
  const path = `/api/admin/businesses/${encodeURIComponent(businessId)}/support-access`;
  const [referrals, setReferrals] = useState<Receipt[] | null>(null);
  const [expiry, setExpiry] = useState(0);
  const [idleUntil, setIdleUntil] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!expiry || !idleUntil) return;
    const clearIfExpired = () => {
      if (Date.now() >= Math.min(expiry, idleUntil)) {
        setExpiry(0);
        setReferrals(null);
        setMessage("Support inspection expired.");
      }
    };
    const timer = window.setTimeout(clearIfExpired, Math.max(0, Math.min(expiry, idleUntil) - Date.now()));
    document.addEventListener("visibilitychange", clearIfExpired);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", clearIfExpired); };
  }, [expiry, idleUntil]);

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const session = await api<{ expiresAt: string }>(path, {
        method: "POST", body: JSON.stringify({ reason: data.get("reason"), caseReference: data.get("caseReference") }),
      });
      const elapsedFrom = Date.now();
      const list = await api<{ referrals: Receipt[] }>(path + "/referrals");
      setExpiry(Date.parse(session.expiresAt));
      setIdleUntil(elapsedFrom + 15 * 60 * 1000);
      setReferrals(list.referrals);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Support inspection could not start.");
    } finally { setBusy(false); }
  }

  async function end() {
    setBusy(true);
    setReferrals(null);
    try {
      await api(path + "/end", { method: "POST", body: "{}" });
      setMessage("Support inspection ended.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not confirm the session ended.");
    } finally { setBusy(false); setExpiry(0); }
  }

  return <div>
    <h3>Masked referral inspection</h3>
    {referrals === null ? <form className="form-grid" onSubmit={start}>
      <label>Support reason<select name="reason" required defaultValue="">
        <option value="" disabled>Choose a reason</option>
        <option value="activation">Activation</option>
        <option value="intake">Referral intake</option>
        <option value="workflow">Workspace workflow</option>
      </select></label>
      <label>Case reference<input name="caseReference" placeholder="BW-123" pattern="BW-[0-9]{1,12}" maxLength={15} required /></label>
      <button className="primary" disabled={busy}>Start read-only inspection</button>
    </form> : <>
      <p>Showing up to 25 recent referrals. Patient details are masked.</p>
      {referrals.length ? <table className="office-table">
        <thead><tr><th scope="col">Received (MT)</th><th scope="col">Status</th></tr></thead>
        <tbody>{referrals.map((row, index) => <tr key={index}><td>{row.receivedDate ?? "Unavailable"}</td><td>{row.status}</td></tr>)}</tbody>
      </table> : <p>No referrals to inspect.</p>}
      <button className="secondary" disabled={busy} onClick={() => void end()}>End inspection</button>
    </>}
    {message && <p role="status">{message}</p>}
  </div>;
}
