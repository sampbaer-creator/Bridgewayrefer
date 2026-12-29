"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../lib/api";

export type Customer = { salesEmail?: string | null; selfSetup?: boolean; priceLabel?: string | null; discounted?: boolean; readyToEngrave?: boolean; cardRequest?: { material: string; quantity: number; finish?: string; logoUrl?: string; partners?: string[] }; testMode?: boolean; businessId: string; name: string; ownerEmail: string; ownerName?: string; notes?: string; plan: string; status: string; billingStatus?: string; createdAt: string; linkExpiresAt?: string; ownerSignedIn: boolean; lastEmail?: string; canIssueLink: boolean };
type Config = { listPrices?: { workspace: number; managedCalling: number }; testMode?: boolean; stripeIssue?: string | null; stripe: boolean; managedCalling: boolean; email: boolean; identity: boolean };
export type Issued = { businessId: string; link: string; email: string; businessName?: string; ownerName?: string; phone?: string;
  /** Set when the customer was just added, rather than sent a new link. */
  added?: boolean };

/** What the salesperson should do next, by the status the API returns. */
export const nextSteps: Record<string, string> = {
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
export const statusLabels: Record<string, string> = {
  "Waiting to start": "Link not opened yet", "Link opened": "Setup started", "Awaiting payment": "Ready to pay",
  "Payment confirmed": "Paid", "Link expired": "Link expired", "Owner account connected": "All set",
};

export const planLabels: Record<string, string> = { workspace: "Referral Workspace", "managed-calling": "Managed Calling", corporate: "Corporate/Custom" };
export const emailLabels: Record<string, string> = {
  demo: "Practice only, so nothing was emailed. The link opens a sample setup page.",
  sent: "We emailed it to the customer.",
  failed: "The email didn’t go through. Copy the link and send it yourself.",
  not_configured: "Email isn’t set up, so nothing was sent. Copy the link and send it yourself.",
  skipped: "We didn’t email it. Copy the link and send it yourself.",
};

/** The customers and their setup links. With `viewing` (a sales access ID), a platform admin gets that salesperson's customers. */
export function useSetupLinks(viewing?: string) {
  const [customers, setCustomers] = useState<Customer[] | null>(null), [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState(""), [busy, setBusy] = useState(""), [issued, setIssued] = useState<Issued | null>(null);

  const load = useCallback(async () => {
    try { const result = await api<{ customers: Customer[]; config: Config }>("/api/admin/onboarding" + (viewing ? `?salesperson=${encodeURIComponent(viewing)}` : "")); setCustomers(result.customers); setConfig(result.config); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load customers."); }
  }, [viewing]);
  useEffect(() => { void load(); }, [load]);

  /** Returns whether the link was created, so the form can clear itself. */
  async function create(values: NewSetupLink) {
    setBusy("create"); setError(""); setIssued(null);
    try {
      const result = await api<{ businessId: string; link: string | null; email: string }>("/api/admin/onboarding", { method: "POST", body: JSON.stringify(values) });
      if (result.link) setIssued({ added: true, businessId: result.businessId, link: result.link, email: result.email, businessName: values.businessName, ownerName: values.ownerName, phone: values.phone });
      await load();
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create the setup link."); return false; }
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

  return { customers, config, error, busy, issued, load, create, newLink };
}

type NewSetupLink = { ownerEmail: string; plan: string; sendEmail: boolean; businessName?: string; ownerName?: string; phone?: string; industry?: string; monthlyPriceUsd?: number; discountMonths?: number | null };

/** What is missing before setup links work, and the Stripe sandbox warning. */
export function SetupNotices({ config, practice = false }: { config: Config | null; practice?: boolean }) {
  return <>
    {config && (!config.stripe || !config.identity || !config.email || !config.managedCalling) && <p className="notice">
      {config.stripeIssue === "test_key" && "Stripe is using a test key. Complete Stripe activation and configure live billing before sending payment invitations. "}
      {!config.stripe && config.stripeIssue !== "test_key" && "Stripe is not configured, so Workspace and Managed Calling links cannot be created. "}
      {config.stripe && !config.managedCalling && "Managed Calling has no Stripe Price configured. "}
      {!config.identity && "Owner sign-in is not configured. "}
      {!config.email && "Email is not set up: links will not be emailed, copy them instead."}
    </p>}

    {!practice && config?.testMode && <p className="notice" role="status"><strong>Stripe sandbox is enabled.</strong> Invitations and Checkout use test payments. No real money is collected. Use Stripe test card 4242 4242 4242 4242 with a future expiry and any three-digit CVC.</p>}
  </>;
}

export function SetupLinkForm({ config, busy, disabled = false, onCreate }: { config: Config | null; busy: boolean; disabled?: boolean; onCreate: (values: NewSetupLink) => Promise<boolean> }) {
  const [plan, setPlan] = useState("workspace"), [sendEmail, setSendEmail] = useState(true);
  const [price, setPrice] = useState(""), [months, setMonths] = useState("");
  const listPrice = (plan === "managed-calling" ? config?.listPrices?.managedCalling : config?.listPrices?.workspace) ?? (plan === "managed-calling" ? 400 : 50);
  const discounted = price !== "" && Number(price) !== listPrice;
  const free = discounted && Number(price) === 0 && !months;
  const ready = config?.identity && (free || config.stripe && (plan !== "managed-calling" || config.managedCalling));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "").trim() || undefined;
    const created = await onCreate({
      ownerEmail: String(data.get("ownerEmail") ?? ""), plan, sendEmail,
      businessName: text("businessName"), ownerName: text("ownerName"), phone: text("phone"), industry: text("industry"),
      ...(discounted ? { monthlyPriceUsd: Number(price), discountMonths: months ? Number(months) : null } : {}),
    });
    if (created) { form.reset(); setPlan("workspace"); setSendEmail(true); setPrice(""); setMonths(""); }
  }

  return <form className="admin-onboarding-form" onSubmit={event => void submit(event)} aria-label="Create setup link"><fieldset className="admin-onboarding-fields" disabled={disabled}>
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
        <button className="admin-primary-action" disabled={busy || !ready}>{busy ? "Creating…" : sendEmail ? "Email setup link" : "Create setup link"}</button>
      </div>
    </fieldset></form>;
}
