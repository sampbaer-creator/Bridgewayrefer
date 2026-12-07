"use client";
import { useRef, useState, type FormEvent } from "react";
import { trackWalkthrough, trackEvent } from "../lib/analytics";
import { api } from "../lib/api";

export default function DemoRequestForm() {
  const requestId = useRef("");
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [error, setError] = useState("");
  function source() {
    try {
      const params = new URLSearchParams(location.search), parts: string[] = [];
      for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) { const value = params.get(key); if (value) parts.push(`${key}=${value}`); }
      const stored = sessionStorage.getItem("bridgeway.landing");
      if (stored) parts.push(stored);
      if (document.referrer && !document.referrer.startsWith(location.origin)) parts.push(`referrer=${document.referrer}`);
      parts.push(`page=${location.pathname}`);
      return parts.join("; ").slice(0, 300);
    } catch { return null; }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const values = new FormData(event.currentTarget); requestId.current ||= crypto.randomUUID();
    try { await api("/api/demo-requests", { method: "POST", body: JSON.stringify({ name: values.get("name"), email: values.get("email"), businessName: values.get("businessName"), phone: values.get("phone") || null, interest: values.get("interest") || null, notes: String(values.get("notes") || "").trim() || null, source: source(), consent: values.get("consent") === "on", submissionId: requestId.current }) }); setDone(true); trackWalkthrough("walkthrough_submitted", "form"); trackEvent("generate_lead", { interest: String(values.get("interest") || "demo") }); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Could not send your request. Please try again."); }
    finally { setBusy(false); }
  }
  if (done) return <div className="bw-form-success" role="status"><h2>Request received</h2><p>Thanks for reaching out. We’ll email you to arrange a time. In the meantime, you can <a href="/pricing">review pricing</a> or <a href="/how-it-works">see how it works</a>.</p></div>;
  return <form onSubmit={submit} className="bw-contact-form" aria-label="Request a walkthrough">
    <div className="bw-name-row">
      <label className="bw-field">Your name<input name="name" autoComplete="name" maxLength={120} required /></label>
      <label className="bw-field">Work email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
    </div>
    <div className="bw-name-row">
      <label className="bw-field">Practice or business<input name="businessName" autoComplete="organization" maxLength={120} required /></label>
      <label className="bw-field">Phone number<input name="phone" type="tel" autoComplete="tel" maxLength={40} pattern="[0-9+()\-. ]{7,40}" title="Use digits, spaces, and + ( ) - ." required /></label>
    </div>
    <label className="bw-field">What are you interested in?<select name="interest" defaultValue="demo">
      <option value="demo">A walkthrough of BridgeWay</option>
      <option value="workspace">Referral Workspace ($50 per location / month)</option>
      <option value="managed-calling">Managed Calling (we call your referrals)</option>
      <option value="custom">Multiple locations or a group practice</option>
    </select></label>
    <label className="bw-field">How do referrals reach you today? <span className="hint">Optional</span><textarea name="notes" rows={3} maxLength={1000} placeholder="For example: about 20 a month from 6 referring offices, tracked in a spreadsheet" /></label>
    <label className="bw-check"><input name="consent" type="checkbox" required /><span>I agree that BridgeWay may contact me about this request. Please do not include patient information.</span></label>
    <p className="bw-form-note bw-contact-privacy">Read our <a href="/privacy">privacy notice</a> before submitting.</p>
    <button className="bw-btn bw-btn-primary bw-btn-lg" disabled={busy}>{busy ? "Sending…" : "Request a walkthrough"}</button>
    {error && <p className="bw-form-alert" role="alert">{error}</p>}
  </form>;
}
