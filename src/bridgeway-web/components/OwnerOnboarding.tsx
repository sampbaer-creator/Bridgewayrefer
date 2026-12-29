"use client";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { api, ApiError, WORKSPACE_KEY } from "../lib/api";
import { DEMO_PATH } from "../lib/demo";
import { ProviderButton } from "./GoogleSignIn";

import NfcCard, { nfcMaterialLabels } from "./NfcCard";
import { cardMaterials } from "../lib/card-materials";
import styles from "./OwnerOnboarding.module.css";

const KEY = "bridgeway.onboarding", DRAFT_KEY = "bridgeway.onboarding-draft";
type Invite = { state: "ready" | "expired" | "done"; businessName?: string | null; plan: string; free?: boolean; priceLabel?: string; contactEmail?: string | null; requested?: boolean };
type Status = { testMode?: boolean; detailsSaved?: boolean; ownerName?: string; ownerPhone?: string; signedInAs?: string; ownerEmail?: string; alertEmail?: string; industry?: string; industryOther?: string; specialty?: string; monthlyPriceUsd?: number; priceLabel?: string; free?: boolean; businessName?: string; plan: string; status: "active" | "awaiting_payment"; paymentConfirmed: boolean };
type View = "loading" | "missing" | "signed-out" | "ready" | "confirming" | "active" | "expired" | "error";
type OfficeDetails = { firstName: string; lastName: string; businessName: string; phone: string; industry: string; industryOther?: string; specialty: string };
type Material = keyof typeof nfcMaterialLabels;
type CardDetails = { material: Material; quantity: number; finish: string; logo?: string; partners: string[] };
type Draft = { workspace: string; office?: OfficeDetails; partners?: string };
const planLabels: Record<string, string> = { workspace: "Referral Workspace", "managed-calling": "Managed Calling" };

/** `demo` shows the same pages on sample data (lib/demo-api.ts): no real sign-in, payment or saved setup link. */
export default function OwnerOnboarding({ demo = false }: { demo?: boolean } = {}) {
  const [link, setLink] = useState<{ workspace: string; token: string } | null>(null);
  const [view, setView] = useState<View>("loading"), [status, setStatus] = useState<Status | null>(null);
  const [office, setOffice] = useState<OfficeDetails>();
  const [industryChoice, setIndustryChoice] = useState<string>();
  const [cards, setCards] = useState<CardDetails>();
  const [material, setMaterial] = useState<Material>("metal");
  const [logo, setLogo] = useState<string>();
  const [readingLogo, setReadingLogo] = useState(false);
  const [side, setSide] = useState<"front" | "back">("front");
  const [step, setStep] = useState<"office" | "cards" | "review">("office");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [partners, setPartners] = useState(""), [quantity, setQuantity] = useState<number | "">(""), [slow, setSlow] = useState(false), [wrongAccount, setWrongAccount] = useState(false);
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [checkout, setCheckout] = useState("");

  const check = useCallback(async (current: { workspace: string; token: string }) => {
    try {
      const result = await api<Status>("/api/onboarding/status", { method: "POST", body: JSON.stringify(current) });
      setStatus(result);
      if (demo && result.status === "active") { setView("active"); return result; }
      if (result.status === "active") { localStorage.setItem(WORKSPACE_KEY, current.workspace); setView("active"); sessionStorage.removeItem(KEY); sessionStorage.removeItem(DRAFT_KEY); window.location.replace("/staff"); return result; }
      setView(result.paymentConfirmed ? "confirming" : "ready"); return result;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setView("signed-out");
      else { setWrongAccount(e instanceof ApiError && e.status === 403); setMessage(e instanceof Error ? e.message : "Could not check this setup link."); setView("error"); }
      return null;
    }
  }, [demo]);

  useEffect(() => {
    if (demo) {
      const sample = { workspace: "demo", token: "demo" };
      setLink(sample);
      void api<Invite>("/api/onboarding/invite", { method: "POST", body: JSON.stringify(sample) }).then(found => { setInvite(found); void check(sample); });
      return;
    }
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    if (fragment.get("token") && fragment.get("workspace")) {
      sessionStorage.setItem(KEY, JSON.stringify({ workspace: fragment.get("workspace"), token: fragment.get("token") }));
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    // The demo email's link names a request instead of a workspace. Create the workspace, then carry on as usual.
    const request = fragment.get("request"), startToken = fragment.get("token");
    if (request && startToken) {
      api<{ workspace: string }>("/api/onboarding/start", { method: "POST", body: JSON.stringify({ request, token: startToken }) }).then(started => {
        sessionStorage.setItem(KEY, JSON.stringify({ workspace: started.workspace, token: startToken }));
        window.location.replace(window.location.pathname);
      }, (e: unknown) => { setMessage(e instanceof Error ? e.message : "Could not open this setup link."); setView("error"); });
      return;
    }
    const returned = new URLSearchParams(window.location.search).get("checkout") || "";
    setCheckout(returned);
    let stored: { workspace: string; token: string } | null = null;
    try { stored = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch { stored = null; }
    if (!stored?.workspace || !stored.token) { setView("missing"); return; }
    setLink(stored);
    try {
      const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null") as Draft | null;
      if (draft?.workspace === stored.workspace) { if (draft.office) setOffice(draft.office); setPartners(draft.partners ?? ""); }
    } catch { /* Drafts are a convenience. */ }
    if (new URLSearchParams(window.location.search).get("error") === "signin") setMessage("Sign-in didn’t finish. Try again, or use a different account.");
    // Say whose setup this is, and catch an expired link, before asking anyone to sign in.
    api<Invite>("/api/onboarding/invite", { method: "POST", body: JSON.stringify(stored) }).then(found => {
      setInvite(found);
      if (found.state === "expired") setView("expired"); else void check(stored!);
    }, (e: unknown) => { setMessage(e instanceof Error ? e.message : "Could not check this setup link."); setView("error"); });
  }, [check, demo]);

  // After Stripe redirects back, wait for the verified webhook to open the workspace. The redirect alone grants nothing.
  useEffect(() => {
    if (!link || !(view === "confirming" || (view === "ready" && checkout === "success"))) return;
    let tries = 0;
    const timer = window.setInterval(() => { tries += 1; if (tries > 40) { window.clearInterval(timer); setSlow(true); return; } void check(link); }, 3000);
    return () => window.clearInterval(timer);
  }, [link, checkout, view, check]);

  // Typed details survive a refresh or a switch of account. The logo is not kept.
  useEffect(() => {
    if (demo || !link || (!office && !partners)) return;
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ workspace: link.workspace, office, partners } satisfies Draft)); } catch { /* Storage is optional. */ }
  }, [demo, link, office, partners]);

  async function switchAccount() {
    setBusy(true); setMessage("");
    if (demo) await api("/api/onboarding/demo-sign-out", { method: "POST", body: "{}" });
    else try { await fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }); } catch { /* The next sign-in replaces the session. */ }
    if (link) await check(link);
    setBusy(false);
  }

  async function requestLink() {
    if (!link) return;
    setBusy(true); setMessage("");
    try { await api("/api/onboarding/request-link", { method: "POST", body: JSON.stringify(link) }); setInvite(value => value && { ...value, requested: true }); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not send your request. Try again."); }
    finally { setBusy(false); }
  }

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
      industry: String(fields.get("industry")), industryOther: String(fields.get("industryOther") ?? "").trim() || undefined, specialty: String(fields.get("specialty")).trim(),
    });
    setStep("cards");
    setMessage("");
  }

  async function previewLogo(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setReadingLogo(true);
    setMessage("");
    try {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Choose a PNG, JPEG, or WebP logo.");
      if (file.size > 2 * 1024 * 1024) throw new Error("Choose a logo up to 2 MB.");
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read that logo. Try another file."));
        reader.readAsDataURL(file);
      });
      setLogo(dataUrl);
      setSide("front");
    } catch (e) {
      input.value = "";
      setMessage(e instanceof Error ? e.message : "Could not read that logo.");
    } finally {
      setReadingLogo(false);
    }
  }

  function saveCards(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readingLogo) return;
    const fields = new FormData(event.currentTarget);
    setCards({ material, partners: partnerList, quantity: Number(fields.get("quantity")), finish: String(fields.get("finish")).trim(), logo: logo?.split(",")[1] });
    setMessage("");
    setStep("review");
  }

  const partnerList = partners.split("\n").map(name => name.trim()).filter((name, i, all) => name && all.findIndex(other => other.toLowerCase() === name.toLowerCase()) === i);
  const [knownFirst, ...knownRest] = (status?.ownerName ?? "").trim().split(/\s+/);
  const help = <p className="hint">Need help? Email <a href={`mailto:${invite?.contactEmail ?? "support@bridgewayrefer.com"}`}>{invite?.contactEmail ?? "support@bridgewayrefer.com"}</a>.</p>;
  const progress = (n: number) => <p className="muted bw-setup-step">Step {n} of 4</p>;
  const industry = industryChoice ?? office?.industry ?? status?.industry ?? "healthcare";
  const free = status?.free ?? invite?.free;
  async function demoSignIn() {
    await api("/api/onboarding/demo-sign-in", { method: "POST", body: "{}" });
    if (link) await check(link);
  }
  const signIn = (provider: "microsoft" | "google") => demo
    ? <span style={{ display: "contents" }} onClickCapture={event => { event.preventDefault(); void demoSignIn(); }}><ProviderButton provider={provider} hrefOverride="#" /></span>
    : <ProviderButton provider={provider} hrefOverride={`/staff/login?flow=onboard&provider=${provider}`} />;
  return <section className={`bw-access ${step === "cards" && view === "ready" && !status?.detailsSaved ? styles.designMode : ""}`} aria-label="Finish setup">
    <div className="bw-access-card">
      <p className="eyebrow">BRIDGEWAY SETUP</p>
      <h1>{status?.businessName ?? invite?.businessName ? `Set up BridgeWay for ${status?.businessName ?? invite?.businessName}` : "Set up BridgeWay"}</h1>
      {status?.testMode && <p className="notice" role="status"><strong>Stripe sandbox</strong> - this is a test workspace. No real money is collected. Use test card 4242 4242 4242 4242, any future expiry, and any three-digit CVC.</p>}
      {view === "loading" && <p role="status">Checking your setup link…</p>}
      {view === "missing" && <p>To start, open the setup link in the email or text we sent you. This page can’t find your setup without it.</p>}
      {view === "signed-out" && <>
        {invite?.state === "done" ? <p>You’re all set up. To open your dashboard, sign in with the same account you used before.</p> : <>
          {invite && <p><strong>{planLabels[invite.plan] ?? invite.plan}{invite.priceLabel ? ` · ${invite.priceLabel}` : ""}</strong></p>}
          <p>Here’s what you’ll do:</p>
          <ol className="bw-setup-steps">
            <li>Sign in with Google or Microsoft.</li>
            <li>Check your business details.</li>
            <li>Choose the cards your referral partners will hand out.</li>
            <li>{free ? "Open your dashboard. There’s nothing to pay." : "Pay by card. Then your dashboard opens."}</li>
          </ol>
          {progress(1)}<h2>Sign in</h2>
          <p className="muted">Pick the account you want to use every time you open your dashboard.</p>
        </>}
        <div className="bw-auth-providers">{signIn("google")}{signIn("microsoft")}</div>
        <p className="hint">Don’t have either? <a href="https://signup.live.com" target="_blank" rel="noreferrer">Create a free Microsoft account</a> with any email address, then come back to this page.</p>
        {help}
      </>}
      {view === "expired" && <>
        <p>This setup link has expired. Ask for a new one and we’ll send it to you.</p>
        {invite?.requested ? <p role="status">We got your request. Look for a new link in your email or texts.</p>
          : <button type="button" className="bw-btn bw-btn-primary" disabled={busy} onClick={() => void requestLink()}>{busy ? "Asking…" : "Ask for a new link"}</button>}
        {help}
      </>}
      {view === "ready" && status && checkout !== "success" && <>
        {status.signedInAs && <p className="hint">Signed in as {status.signedInAs}. <button type="button" className="bw-link-button" disabled={busy} onClick={() => void switchAccount()}>Use a different account</button></p>}
        {checkout === "cancelled" && <p className="notice" role="status">You haven’t been charged. Your details are saved, so you can pay whenever you’re ready.</p>}
        {!status.detailsSaved && step === "office" && <form className="bw-contact-form" onSubmit={saveOffice}>
          {progress(2)}<h2>Check your details</h2><p className="muted">Fix anything that isn’t right.</p>
          <div className="bw-name-row">
            <label className="bw-field">First name<input name="firstName" defaultValue={office?.firstName ?? knownFirst} autoComplete="given-name" required maxLength={60} /></label>
            <label className="bw-field">Last name<input name="lastName" defaultValue={office?.lastName ?? knownRest.join(" ")} autoComplete="family-name" required maxLength={60} /></label>
          </div>
          <label className="bw-field">Your phone number (optional)<input name="phone" type="tel" defaultValue={office?.phone ?? status.ownerPhone} autoComplete="tel" maxLength={40} /></label>
          <label className="bw-field">Business name<input name="businessName" aria-describedby="onboarding-name-hint" defaultValue={office?.businessName ?? status.businessName} autoComplete="organization" required minLength={2} maxLength={120} /></label>
          <p id="onboarding-name-hint" className="hint">This is the name on your cards and your referral form.</p>
          <label className="bw-field">Industry<select name="industry" value={industry} onChange={event => setIndustryChoice(event.target.value)} required>
            <option value="healthcare">Healthcare</option><option value="trades">Home service trades</option><option value="other">Other</option>
          </select></label>
          {industry === "other" && <label className="bw-field">What’s your industry?<input name="industryOther" defaultValue={office?.industryOther ?? status.industryOther} required pattern=".*\S.*" title="Type your industry" maxLength={120} /></label>}
          <label className="bw-field">Specialty (optional)<input name="specialty" defaultValue={office?.specialty ?? status.specialty} placeholder="e.g. Orthodontics" maxLength={120} /></label>
          <button className="bw-btn bw-btn-primary">Next: Choose your cards</button>
        </form>}
        {!status.detailsSaved && step === "cards" && <form className={styles.designer} onSubmit={saveCards}>
          <div>{progress(3)}<h2>Choose your cards</h2><p className="muted">Your referral partners hand these out. When someone taps one with a phone, your referral form opens.</p></div>
          <div className={styles.preview} role="group" aria-label="NFC card preview">
            <div key={material} className={styles.cardEntrance}>
              <NfcCard material={material} name={office?.businessName || "Your business"} logo={logo}
                partner="" side={side} centerLogo interactive onFlip={() => setSide(value => value === "front" ? "back" : "front")} />
            </div>
            <div className={styles.sides} role="group" aria-label="Card side">
              <button type="button" aria-pressed={side === "front"} onClick={() => setSide("front")}>Front</button>
              <button type="button" aria-pressed={side === "back"} onClick={() => setSide("back")}>Back</button>
            </div>
            <p className="hint">{`${nfcMaterialLabels[material]} card preview · Standard finish`}</p>
            <p>Your logo will be engraved in the middle of each card.</p>
          </div>
          <div className={styles.fields}>
            <label className="bw-field">Who sends you referrals? (optional)<textarea name="partners" rows={3} value={partners} onChange={event => setPartners(event.target.value)} placeholder={"One per line, like\nSmile Dental\nDr. Lee"} aria-describedby="onboarding-partners-hint" /></label>
            <p id="onboarding-partners-hint" className="hint">List one business or person per line. Each gets their own card, so you can see who sent each referral. You can add more later.</p>
            <label className="bw-field">Material<select name="material" value={material} required onChange={event => {
              setMaterial(event.target.value as Material);
              setSide("front");
            }}>
              {cardMaterials.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select></label>
            <label className="bw-field">How many cards?<input name="quantity" type="number" min={1} max={1000} step={1} value={quantity === "" ? Math.max(1, partnerList.length) : quantity} onChange={event => setQuantity(event.target.value === "" ? "" : Number(event.target.value))} required /></label>
            <label className="bw-field">Color or finish you’d like (optional)<input name="finish" maxLength={60} defaultValue={cards?.finish} /></label>
            <label className="bw-field">Your logo (optional)<input name="logo" type="file" accept="image/png,image/jpeg,image/webp" disabled={readingLogo} onChange={previewLogo} aria-describedby="onboarding-logo-hint" /></label>
            <p id="onboarding-logo-hint" className="hint">{logo ? "Logo added to the preview. Choose another file to replace it." : "Use a PNG, JPEG or WebP up to 2 MB and 2048 × 2048 pixels."}</p>
            <p className="notice">{status.free ? "We order your cards after you finish setup." : "We order your cards after you pay."} They take about 2–4 weeks to arrive.</p>
            <div className="bw-signup-actions">
              <button type="button" className="bw-btn bw-btn-secondary" disabled={readingLogo} onClick={() => setStep("office")}>Back</button>
              <button className="bw-btn bw-btn-primary" disabled={readingLogo}>{status.free ? "Next: Review" : "Next: Review and pay"}</button>
            </div>
          </div>
        </form>}
        {(status.detailsSaved || step === "review") && <>
          {progress(4)}<h2>{status.free ? "Review and finish" : "Review and pay"}</h2>
          <dl className="bw-setup-details">
            <dt>Business</dt><dd>{office?.businessName ?? status.businessName}</dd>
            <dt>Plan</dt><dd>{planLabels[status.plan] ?? status.plan}{status.priceLabel ? ` · ${status.priceLabel}` : status.monthlyPriceUsd != null && ` · $${status.monthlyPriceUsd}/month`}</dd>
            {cards && <><dt>Cards</dt><dd>{cards.quantity} {cards.material}{cards.finish ? ` · ${cards.finish}` : ""}{cards.logo ? " · Logo added" : ""}</dd></>}
            {!!cards?.partners.length && <><dt>Partners</dt><dd>{cards.partners.join(", ")}</dd></>}
          </dl>
          <p>{status.free ? "No payment is needed. Your dashboard opens right away." : "Cards for your partners are included in your plan. You’ll pay on Stripe’s secure page, then come back here and your dashboard opens."}</p>
          <p>{status.free ? "After you finish" : "After you pay"}, we’ll check the design and quantity with you, then order your cards. They take about 2–4 weeks to arrive.</p>
          {demo && !status.free && <p className="notice">In this demo, payment is skipped.</p>}
          <div className="bw-signup-actions">
            {!status.detailsSaved && <button type="button" className="bw-btn bw-btn-secondary" disabled={busy} onClick={() => setStep("cards")}>Back</button>}
            <button className="bw-btn bw-btn-primary" disabled={busy} onClick={() => void pay()}>{status.free ? busy ? "Opening your dashboard…" : "Open my dashboard" : busy ? "Opening Stripe…" : status.testMode ? "Continue to test payment" : "Continue to payment"}</button>
          </div>
        </>}
      </>}
      {(view === "confirming" || (view === "ready" && checkout === "success")) && <>
        <p role="status">{slow ? "This is taking longer than usual. Please don’t pay again. Check once more, or email us if it still isn’t ready." : "Thanks! We’re confirming your payment. Your dashboard will open by itself in a moment."}</p>
        {slow && help}
        {link && <button type="button" className="bw-btn bw-btn-secondary" onClick={() => void check(link)}>Check payment status</button>}
      </>}
      {view === "active" && <>
        <p>You’re all set. Your dashboard is ready.</p>
        <a className="bw-btn bw-btn-primary" href={demo ? DEMO_PATH : "/staff"} onClick={() => { if (!demo) sessionStorage.removeItem(KEY); }}>Open your dashboard</a>
      </>}
      {view === "error" && <><p role="alert">{message}</p>{wrongAccount && <div className="bw-signup-actions"><button type="button" className="bw-btn bw-btn-primary" disabled={busy} onClick={() => void switchAccount()}>Use a different account</button></div>}{help}</>}
      {message && view !== "error" && <p role="alert" className="bw-form-alert">{message}</p>}
    </div>
  </section>;
}
