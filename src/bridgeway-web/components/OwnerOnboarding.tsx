"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiError, WORKSPACE_KEY } from "../lib/api";
import { ProviderButton } from "./GoogleSignIn";

const KEY = "bridgeway.onboarding";
type Status = { testMode?: boolean; detailsSaved?: boolean; ownerName?: string; ownerEmail?: string; alertEmail?: string; industry?: string; specialty?: string; monthlyPriceUsd?: number; businessName?: string; plan: string; status: "active" | "awaiting_payment"; paymentConfirmed: boolean };
type View = "loading" | "missing" | "signed-out" | "ready" | "confirming" | "active" | "error";
type OfficeDetails = { firstName: string; lastName: string; businessName: string; phone: string; industry: string; specialty: string };
type CardDetails = { material: string; quantity: number; finish: string; logo?: string };
const planLabels: Record<string, string> = { workspace: "Workspace", "managed-calling": "Managed Calling" };

export default function OwnerOnboarding() {
  const [link, setLink] = useState<{ workspace: string; token: string } | null>(null);
  const [view, setView] = useState<View>("loading"), [status, setStatus] = useState<Status | null>(null);
  const [office, setOffice] = useState<OfficeDetails>();
  const [cards, setCards] = useState<CardDetails>();
  const [step, setStep] = useState<"office" | "cards" | "review">("office");
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [checkout, setCheckout] = useState("");

  const check = useCallback(async (current: { workspace: string; token: string }) => {
    try {
      const result = await api<Status>("/api/onboarding/status", { method: "POST", body: JSON.stringify(current) });
      setStatus(result);
      if (result.status === "active") { localStorage.setItem(WORKSPACE_KEY, current.workspace); setView("active"); sessionStorage.removeItem(KEY); window.location.replace("/staff"); return result; }
      setView(result.paymentConfirmed ? "confirming" : "ready"); return result;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setView("signed-out");
      else { setMessage(e instanceof Error ? e.message : "Could not check this setup link."); setView("error"); }
      return null;
    }
  }, []);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    if (fragment.get("token") && fragment.get("workspace")) {
      sessionStorage.setItem(KEY, JSON.stringify({ workspace: fragment.get("workspace"), token: fragment.get("token") }));
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    const returned = new URLSearchParams(window.location.search).get("checkout") || "";
    setCheckout(returned);
    let stored: { workspace: string; token: string } | null = null;
    try { stored = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch { stored = null; }
    if (!stored?.workspace || !stored.token) { setView("missing"); return; }
    setLink(stored);
    void check(stored);
  }, [check]);

  // After Stripe redirects back, wait for the verified webhook to open the workspace. The redirect alone grants nothing.
  useEffect(() => {
    if (!link || !(view === "confirming" || (view === "ready" && checkout === "success"))) return;
    let tries = 0;
    const timer = window.setInterval(() => { tries += 1; if (tries > 40) { window.clearInterval(timer); return; } void check(link); }, 3000);
    return () => window.clearInterval(timer);
  }, [link, checkout, view, check]);

  async function pay() {
    if (!link || busy || (!status?.detailsSaved && (!office || !cards))) return;
    setBusy(true); setMessage("");
    try {
      const result = await api<{ url?: string; active?: boolean; paymentConfirmed?: boolean }>("/api/onboarding/checkout", { method: "POST", body: JSON.stringify({ ...link, confirmDetails: true, details: status?.detailsSaved ? undefined : { ...office, ...cards } }) });
      if (result.url) { window.location.assign(result.url); return; }
      if (result.paymentConfirmed) { setCheckout("success"); setView("confirming"); }
      else await check(link);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not open checkout. Try again."); }
    finally { setBusy(false); }
  }

  function saveOffice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setOffice({
      firstName: String(fields.get("firstName")).trim(), lastName: String(fields.get("lastName")).trim(),
      businessName: String(fields.get("businessName")).trim(), phone: String(fields.get("phone")).trim(),
      industry: String(fields.get("industry")), specialty: String(fields.get("specialty")).trim(),
    });
    setStep("cards");
    setMessage("");
  }

  async function saveCards(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const file = fields.get("logo");
    setBusy(true);
    setMessage("");
    try {
      let logo = cards?.logo;
      if (file instanceof File && file.size > 0) {
        if (file.size > 2 * 1024 * 1024) throw new Error("Choose a logo up to 2 MB.");
        logo = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = () => reject(new Error("Could not read that logo. Try another file."));
          reader.readAsDataURL(file);
        });
      }
      setCards({ material: String(fields.get("material")), quantity: Number(fields.get("quantity")), finish: String(fields.get("finish")).trim(), logo });
      setStep("review");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not save the card selection.");
    } finally {
      setBusy(false);
    }
  }

  const signIn = (provider: "microsoft" | "google") => <ProviderButton provider={provider} hrefOverride={`/staff/login?flow=onboard&provider=${provider}`} />;
  return <section className="bw-access" aria-label="Finish setup">
    <div className="bw-access-card">
      <p className="eyebrow">BRIDGEWAY SETUP</p>
      <h1>{status?.businessName ? `Finish setting up ${status.businessName}` : "Finish your BridgeWay setup"}</h1>
      {status?.testMode && <p className="notice" role="status"><strong>Stripe sandbox</strong> - this is a test workspace. No real money is collected. Use test card 4242 4242 4242 4242, any future expiry, and any three-digit CVC.</p>}
      {view === "loading" && <p role="status">Checking your setup link…</p>}
      {view === "missing" && <p>Open the setup link from your BridgeWay email or text. If it has expired, ask BridgeWay for a new one.</p>}
      {view === "signed-out" && <>
        <p className="muted">Sign in with the email address that received this link.</p>
        <div className="bw-auth-providers">{signIn("microsoft")}{signIn("google")}</div>
      </>}
      {view === "ready" && status && checkout !== "success" && <>
        {checkout === "cancelled" && <p className="notice" role="status">Checkout was canceled. You can resume payment with your saved details.</p>}
        {!status.detailsSaved && step === "office" && <form className="bw-contact-form" onSubmit={saveOffice}>
          <h2>Office details</h2>
          <div className="bw-name-row">
            <label className="bw-field">First name<input name="firstName" defaultValue={office?.firstName} autoComplete="given-name" required maxLength={60} /></label>
            <label className="bw-field">Last name<input name="lastName" defaultValue={office?.lastName} autoComplete="family-name" required maxLength={60} /></label>
          </div>
          <label className="bw-field">Work email<input type="email" value={status.ownerEmail ?? ""} readOnly /></label>
          <label className="bw-field">Phone (optional)<input name="phone" type="tel" defaultValue={office?.phone} autoComplete="tel" maxLength={40} /></label>
          <label className="bw-field">Practice or office name<input name="businessName" defaultValue={office?.businessName ?? status.businessName} autoComplete="organization" required minLength={2} maxLength={120} /></label>
          <label className="bw-field">Industry<select name="industry" defaultValue={office?.industry ?? status.industry ?? "healthcare"} required>
            <option value="healthcare">Healthcare (includes dental)</option><option value="trades">Home service trades</option><option value="other">Other</option>
          </select></label>
          <label className="bw-field">Business specialty<input name="specialty" defaultValue={office?.specialty ?? status.specialty} placeholder="e.g. Orthodontics" required maxLength={120} /></label>
          <button className="bw-btn bw-btn-primary">Next: Choose NFC cards</button>
        </form>}
        {!status.detailsSaved && step === "cards" && <form className="bw-contact-form" onSubmit={saveCards}>
          <h2>Design your NFC cards</h2>
          <label className="bw-field">Material<select name="material" defaultValue={cards?.material ?? ""} required>
            <option value="" disabled>Choose a material</option><option value="metal">Metal</option><option value="wood">Wood</option><option value="plastic">Plastic</option>
          </select></label>
          <label className="bw-field">Quantity<input name="quantity" type="number" min={1} max={1000} step={1} defaultValue={cards?.quantity ?? 1} required /></label>
          <label className="bw-field">Preferred color or finish (optional)<input name="finish" maxLength={60} defaultValue={cards?.finish} /></label>
          <label className="bw-field">Upload logo (optional)<input name="logo" type="file" accept="image/png,image/jpeg,image/webp" /></label>
          <p className="hint">{cards?.logo ? "Logo selected. Choose another file to replace it." : "PNG, JPEG, or WebP, up to 2 MB and 2048 × 2048 pixels."}</p>
          <div className="bw-signup-actions">
            <button type="button" className="bw-btn bw-btn-secondary" disabled={busy} onClick={() => setStep("office")}>Back</button>
            <button className="bw-btn bw-btn-primary" disabled={busy}>Next: Review and pay</button>
          </div>
        </form>}
        {(status.detailsSaved || step === "review") && <>
          <h2>Review and pay</h2>
          <dl className="bw-setup-details">
            <dt>Office</dt><dd>{office?.businessName ?? status.businessName}</dd>
            <dt>Subscription</dt><dd>{planLabels[status.plan] ?? status.plan}{status.monthlyPriceUsd != null && ` · $${status.monthlyPriceUsd}/month`}</dd>
            {cards && <><dt>NFC card request</dt><dd>{cards.quantity} {cards.material}{cards.finish ? ` · ${cards.finish}` : ""}{cards.logo ? " · Logo added" : ""}</dd></>}
          </dl>
          <p>Stripe collects your subscription payment. BridgeWay will confirm card pricing, available finishes, and delivery with you separately.</p>
          <div className="bw-signup-actions">
            {!status.detailsSaved && <button type="button" className="bw-btn bw-btn-secondary" disabled={busy} onClick={() => setStep("cards")}>Back</button>}
            <button className="bw-btn bw-btn-primary" disabled={busy} onClick={() => void pay()}>{busy ? "Opening Stripe…" : status.testMode ? "Continue to test payment" : "Continue to payment"}</button>
          </div>
        </>}
      </>}
      {(view === "confirming" || (view === "ready" && checkout === "success")) && <>
        <p role="status">Waiting for Stripe to confirm your payment. This page updates automatically.</p>
        {link && <button type="button" className="bw-btn bw-btn-secondary" onClick={() => void check(link)}>Check payment status</button>}
      </>}
      {view === "active" && <>
        <p>Your workspace is ready.</p>
        <a className="bw-btn bw-btn-primary" href="/staff" onClick={() => sessionStorage.removeItem(KEY)}>Open your dashboard</a>
      </>}
      {view === "error" && <><p role="alert">{message}</p><p><a href="/sign-in">Sign in with a different account</a></p></>}
      {message && view !== "error" && <p role="alert" className="bw-form-alert">{message}</p>}
    </div>
  </section>;
}
