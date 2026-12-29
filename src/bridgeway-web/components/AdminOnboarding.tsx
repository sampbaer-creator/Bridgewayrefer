"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import MailboxSettings from "./MailboxSettings";
import SalesPeople from "./SalesPeople";
import SetupLinkShare from "./SetupLinkShare";
import { api } from "../lib/api";

type Customer = { salesEmail?: string | null; selfSetup?: boolean; priceLabel?: string | null; discounted?: boolean; readyToEngrave?: boolean; cardRequest?: { material: string; quantity: number; finish?: string; logoUrl?: string; partners?: string[] }; testMode?: boolean; businessId: string; name: string; ownerEmail: string; ownerName?: string; notes?: string; plan: string; status: string; billingStatus?: string; createdAt: string; linkExpiresAt?: string; ownerSignedIn: boolean; lastEmail?: string; canIssueLink: boolean };
type Config = { listPrices?: { workspace: number; managedCalling: number }; testMode?: boolean; stripeIssue?: string | null; stripe: boolean; managedCalling: boolean; email: boolean; identity: boolean };
type Issued = { businessId: string; link: string; email: string; businessName?: string; ownerName?: string; phone?: string };

const nextSteps: Record<string, string> = {
  "Waiting to start": "Text or call to make sure they got it.",
  "Link opened": "They haven’t finished. Ask if they need help.",
  "Awaiting payment": "Their details are saved. They only need to pay.",
  "Payment confirmed": "Their dashboard is opening.",
  "Link expired": "Send them a new link.",
  "Asked for a new link": "They want to continue. Send them a new link.",
  "Needs attention": "There’s a payment or account problem. Ask BridgeWay to check.",
  "Owner account connected": "Their dashboard is open.",
};
/** Clearer names for the statuses the API returns. */
const statusLabels: Record<string, string> = {
  "Waiting to start": "Link not opened yet", "Link opened": "Setup started", "Awaiting payment": "Ready to pay",
  "Payment confirmed": "Paid", "Link expired": "Link expired", "Owner account connected": "All set",
};

const planLabels: Record<string, string> = { workspace: "Referral Workspace", "managed-calling": "Managed Calling", corporate: "Corporate/Custom" };
const emailLabels: Record<string, string> = {
  demo: "Practice only, so nothing was emailed. The link opens a sample setup page.",
  sent: "We emailed it to the customer.",
  failed: "The email didn’t go through. Copy the link and send it yourself.",
  not_configured: "Email isn’t set up, so nothing was sent. Copy the link and send it yourself.",
  skipped: "We didn’t email it. Copy the link and send it yourself.",
};

/** Setup links, for a platform admin or (with `sales`) a salesperson, who sees only the customers they added.
 * With `viewing` (a sales access ID), a platform admin sees that salesperson's list and can't change anything. */
export default function AdminOnboarding({ sales = false, practice = false, viewing }: { sales?: boolean; practice?: boolean; viewing?: string } = {}) {
  const [customers, setCustomers] = useState<Customer[] | null>(null), [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState(""), [busy, setBusy] = useState(""), [issued, setIssued] = useState<Issued | null>(null)
  const [plan, setPlan] = useState("workspace"), [sendEmail, setSendEmail] = useState(true);
  const [price, setPrice] = useState(""), [months, setMonths] = useState("");

  const load = useCallback(async () => {
    try { const result = await api<{ customers: Customer[]; config: Config }>("/api/admin/onboarding" + (viewing ? `?salesperson=${encodeURIComponent(viewing)}` : "")); setCustomers(result.customers); setConfig(result.config); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load customers."); }
  }, [viewing]);
  useEffect(() => { void load(); }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "").trim() || undefined;
    const known = { businessName: text("businessName"), ownerName: text("ownerName"), phone: text("phone"), industry: text("industry") };
    setBusy("create"); setError(""); setIssued(null);
    try {
      const result = await api<{ businessId: string; link: string | null; email: string }>("/api/admin/onboarding", { method: "POST", body: JSON.stringify({
        ownerEmail: data.get("ownerEmail"), plan, sendEmail, ...known,
        ...(discounted ? { monthlyPriceUsd: Number(price), discountMonths: months ? Number(months) : null } : {}),
      }) });
      if (result.link) setIssued({ businessId: result.businessId, link: result.link, email: result.email, businessName: known.businessName, ownerName: known.ownerName, phone: known.phone });
      form.reset(); setPlan("workspace"); setSendEmail(true); setPrice(""); setMonths(""); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create the setup link."); }
    finally { setBusy(""); }
  }

  async function newLink(customer: Customer, sendEmail: boolean) {
    setBusy(customer.businessId); setError(""); setIssued(null);
    try {
      const result = await api<Issued>(`/api/admin/onboarding/${encodeURIComponent(customer.businessId)}/link`, { method: "POST", body: JSON.stringify({ sendEmail }) });
      setIssued({ ...result, businessName: customer.name === "Setup invitation" ? undefined : customer.name, ownerName: customer.ownerName }); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not issue a new link."); }
    finally { setBusy(""); }
  }

  const listPrice = (plan === "managed-calling" ? config?.listPrices?.managedCalling : config?.listPrices?.workspace) ?? (plan === "managed-calling" ? 400 : 50);
  const discounted = price !== "" && Number(price) !== listPrice;
  const free = discounted && Number(price) === 0 && !months;
  const ready = config?.identity && (free || config.stripe && (plan !== "managed-calling" || config.managedCalling));
  return <section className="card admin-customer-onboarding" id="admin-onboarding" aria-label="Setup links">
    <div className="admin-directory-heading"><div><h2>{sales ? "Sign up a customer" : "Setup links"}</h2><p className="muted">Send a new customer their own link. They sign in, check their details, choose their cards and pay. Then their dashboard opens.</p></div></div>
    {config && (!config.stripe || !config.identity || !config.email || !config.managedCalling) && <p className="notice">
      {config.stripeIssue === "test_key" && "Stripe is using a test key. Complete Stripe activation and configure live billing before sending payment invitations. "}
      {!config.stripe && config.stripeIssue !== "test_key" && "Stripe is not configured, so Workspace and Managed Calling links cannot be created. "}
      {config.stripe && !config.managedCalling && "Managed Calling has no Stripe Price configured. "}
      {!config.identity && "Owner sign-in is not configured. "}
      {!config.email && "Email is not set up: links will not be emailed, copy them instead."}
    </p>}

    {!practice && config?.testMode && <p className="notice" role="status"><strong>Stripe sandbox is enabled.</strong> Invitations and Checkout use test payments. No real money is collected. Use Stripe test card 4242 4242 4242 4242 with a future expiry and any three-digit CVC.</p>}
    {!sales && <MailboxSettings />}
    {!sales && <SalesPeople />}
    <form className="admin-onboarding-form" onSubmit={create} aria-label="Create setup link"><fieldset className="admin-onboarding-fields" disabled={Boolean(viewing)}>
      <h3>New setup link</h3>
      <p className="muted">Only the email is required. Anything else you add is filled in for them.</p>
      <div className="admin-onboarding-grid">
        <label>Customer’s email<input name="ownerEmail" type="email" required maxLength={254} autoComplete="off" /></label>
        <label>Business name (optional)<input name="businessName" minLength={2} maxLength={120} autoComplete="off" /></label>
        <label>Customer’s name (optional)<input name="ownerName" maxLength={121} autoComplete="off" /></label>
        <label>Mobile number, to text the link (optional)<input name="phone" type="tel" maxLength={40} autoComplete="off" /></label>
        <label>Industry<select name="industry" defaultValue=""><option value="">Let them choose</option><option value="healthcare">Healthcare</option><option value="trades">Home service trades</option><option value="other">Other</option></select></label>
        <label>Plan<select name="plan" value={plan} onChange={e => { setPlan(e.target.value); setPrice(""); setMonths(""); }}>
          <option value="workspace">Referral Workspace</option><option value="managed-calling">Managed Calling</option>
        </select></label>
        <label>Monthly price ($)<input name="price" type="number" inputMode="numeric" min={0} max={listPrice} step={1} value={price} placeholder={`${listPrice} (normal price)`} onChange={e => setPrice(e.target.value)} /></label>
        {discounted && <label>Discount lasts<select name="months" value={months} onChange={e => setMonths(e.target.value)}>
          <option value="">{Number(price) === 0 ? "No end date" : "As long as they subscribe"}</option><option value="3">First 3 months</option><option value="6">First 6 months</option><option value="12">First 12 months</option>
        </select></label>}
      </div>
      {discounted && <p className="hint" role="status">{free ? "Free: they won’t be asked to pay. Their dashboard opens as soon as they finish setup. Use this for demo businesses and free accounts." : <>They pay ${price}/month{months ? ` for the first ${months} months, then $${listPrice}/month` : `, not $${listPrice}`}. They’ll see this price in their email, on the setup page and when they pay.</>}</p>}
      <div className="admin-onboarding-submit">
        <label className="admin-onboarding-check"><input name="sendEmail" type="checkbox" checked={sendEmail} onChange={e => setSendEmail(e.target.checked)} /> Email the link to them</label>
        <button className="admin-primary-action" disabled={busy === "create" || !ready}>{busy === "create" ? "Creating…" : sendEmail ? "Email setup link" : "Create setup link"}</button>
      </div>
    </fieldset></form>

    {error && <p className="error-message" role="alert">{error}</p>}
    {issued && <SetupLinkShare key={issued.link} link={issued.link} businessName={issued.businessName} ownerName={issued.ownerName} phone={issued.phone} note={emailLabels[issued.email]} />}

    <div className="admin-table"><table className="office-table"><thead><tr><th>Business</th><th>Customer</th><th>Plan</th><th>Status</th><th>Cards</th><th>Added</th><th>New link</th></tr></thead><tbody>
      {(customers ?? []).map(c => <tr key={c.businessId}>
        <td data-label="Business">{c.name}{c.notes && <small className="muted admin-onboarding-note" title={c.notes}>{c.notes}</small>}</td>
        <td data-label="Owner">{!sales && c.salesEmail && <small className="muted">Added by {c.salesEmail}</small>}{c.selfSetup && <small className="muted">Started from the demo email</small>}{c.ownerName && <strong className="admin-onboarding-owner">{c.ownerName}</strong>}<small className="muted">{c.ownerEmail}{c.ownerSignedIn && " · signed in"}</small></td>
        <td data-label="Plan">{planLabels[c.plan] ?? c.plan}{c.discounted && c.priceLabel && <small className="muted admin-onboarding-note" title={c.priceLabel}>{c.priceLabel}</small>}</td>
        <td data-label="Status"><span className="admin-status-pill" data-live={c.status === "Owner account connected"}>{statusLabels[c.status] ?? c.status}</span>{c.testMode && <small className="muted"> Sandbox workspace</small>}{c.lastEmail && <small className="muted">Email: {c.lastEmail}</small>}{nextSteps[c.status] && <small className="muted">{nextSteps[c.status]}</small>}{c.linkExpiresAt && c.canIssueLink && <small className="muted"> {c.status === "Link expired" ? "Expired" : "Link expires"} {new Date(c.linkExpiresAt).toLocaleDateString()}</small>}</td>
        <td data-label="Cards">{c.cardRequest && <>
          <strong>{c.readyToEngrave ? "Ready to make" : "Don’t make yet: not paid"}</strong><br />
          {c.cardRequest.quantity} {c.cardRequest.material}{c.cardRequest.finish ? ` · ${c.cardRequest.finish}` : ""}
          {!!c.cardRequest.partners?.length && <small className="muted">For: {c.cardRequest.partners.join(", ")}</small>}
          {c.cardRequest.logoUrl && <small><a href={c.cardRequest.logoUrl} target="_blank" rel="noreferrer">View logo</a></small>}
        </>}</td>
        <td data-label="Added">{new Date(c.createdAt).toLocaleDateString()}</td>
        <td data-label="New link">{c.plan === "corporate"
          ? <a className="secondary" href={`mailto:${c.ownerEmail}?subject=${encodeURIComponent("BridgeWay setup for " + c.name)}`}>Contact owner</a>
          : c.canIssueLink ? <span className="admin-onboarding-actions">
            <button type="button" className="secondary" disabled={Boolean(viewing) || busy === c.businessId} onClick={() => void newLink(c, true)}>Email it</button>
            <button type="button" className="secondary" disabled={Boolean(viewing) || busy === c.businessId} onClick={() => void newLink(c, false)}>Copy or text it</button>
          </span> : <span className="muted">—</span>}</td>
      </tr>)}
      {customers && !customers.length && <tr><td colSpan={7}>{viewing ? "They haven’t added any customers yet." : "No customers yet. Send your first setup link above."}</td></tr>}
      {!customers && !error && <tr><td colSpan={7}>Loading customers…</td></tr>}
    </tbody></table></div>
    {!!customers?.some(c => c.canIssueLink) && <p className="hint">A new link replaces the old one, so the old link stops working.</p>}
  </section>;
}
