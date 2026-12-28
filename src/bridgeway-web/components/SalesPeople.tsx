"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { CopyButton } from "./CopyButton";

type Person = { id: string; email: string; minPriceUsd: number; state: "Pending" | "Active"; expiresAt: string };

/** Platform admin: who can send setup links without full admin access. */
export default function SalesPeople({ listPrice }: { listPrice: number }) {
  const [people, setPeople] = useState<Person[] | null>(null), [issued, setIssued] = useState<{ link: string; email: string } | null>(null);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [removing, setRemoving] = useState("");
  const load = useCallback(async () => {
    try { setPeople((await api<{ people: Person[] }>("/api/admin/sales")).people); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load sales access."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget, data = new FormData(form), lowest = String(data.get("minPrice"));
    setBusy(true); setError(""); setIssued(null);
    try {
      setIssued(await api("/api/admin/sales", { method: "POST", body: JSON.stringify({ email: data.get("email"), minPriceUsd: lowest ? Number(lowest) : null }) }));
      form.reset(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create sales access."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    setBusy(true); setError("");
    try { await api(`/api/admin/sales/${encodeURIComponent(id)}`, { method: "DELETE", body: "{}" }); setRemoving(""); setIssued(null); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not remove sales access."); }
    finally { setBusy(false); }
  }

  return <section className="admin-onboarding-form" aria-label="Sales access">
    <h3>Sales access</h3>
    <p className="muted">Salespeople can send setup links and follow the customers they added. They can&apos;t see referrals, billing or other customers.</p>
    {people?.map(person => <div className="card-row" key={person.id}>
      <div><strong>{person.email}</strong><small>{person.state === "Active" ? "Active" : `Link not used yet, expires ${new Date(person.expiresAt).toLocaleDateString()}`} · lowest price ${person.minPriceUsd}</small></div>
      <div className="admin-onboarding-actions">{removing === person.id
        ? <><button type="button" className="secondary" disabled={busy} onClick={() => void remove(person.id)}>Confirm remove</button><button type="button" className="secondary" onClick={() => setRemoving("")}>Cancel</button></>
        : <button type="button" className="secondary" onClick={() => setRemoving(person.id)}>Remove</button>}</div>
    </div>)}
    <form onSubmit={invite} aria-label="Add a salesperson">
      <div className="admin-onboarding-grid">
        <label>Salesperson email<input name="email" type="email" required maxLength={254} autoComplete="off" /></label>
        <label>Lowest price they can offer ($)<input name="minPrice" type="number" inputMode="numeric" min={0} max={listPrice} step={1} placeholder={`${listPrice} (no discounts)`} /></label>
      </div>
      <div className="admin-onboarding-submit"><span className="hint">They must sign in with this exact email.</span><button className="secondary" disabled={busy}>Create sales link</button></div>
    </form>
    {error && <p className="error-message" role="alert">{error}</p>}
    {issued && <div className="admin-onboarding-issued" role="status">
      <p><strong>Send this link to {issued.email}.</strong> It works once and expires in 7 days.</p>
      <div className="admin-onboarding-link"><input readOnly value={issued.link} aria-label="Sales link" onFocus={e => e.currentTarget.select()} />
        <CopyButton value={issued.link} label="Copy link" name="Copy sales link" copiedName="Sales link copied" /></div>
    </div>}
  </section>;
}
