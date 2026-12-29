"use client";
import { useRef, useState, type FormEvent } from "react";
import { trackWalkthrough } from "../lib/analytics";
import { api } from "../lib/api";

export default function DemoRequestForm() {
  const requestId = useRef("");
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError("");
    const values = new FormData(event.currentTarget); requestId.current ||= crypto.randomUUID();
    try { await api("/api/demo-requests", { method: "POST", body: JSON.stringify({ name: values.get("name"), email: values.get("email"), businessName: values.get("businessName"), phone: values.get("phone") || null, consent: values.get("consent") === "on", submissionId: requestId.current, website: values.get("website") || "" }) }); setDone(true); trackWalkthrough("walkthrough_submitted", "form"); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Could not send your request. Please try again."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  if (done) return <div className="bw-form-success" role="status"><h2>Check your email</h2><p>Thanks for reaching out! We’re sending you a short video and a link to the demo.</p></div>;
  return <form onSubmit={submit} className="bw-contact-form" aria-labelledby="start-your-bridge-title">
    <h3 className="walkthrough-form-title" id="start-your-bridge-title">Start Your Bridge</h3>
    <div className="bw-name-row">
      <label className="bw-field">Your name<input name="name" autoComplete="name" maxLength={120} required /></label>
      <label className="bw-field">Work email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
    </div>
    <div className="bw-name-row">
      <label className="bw-field">Practice or business<input name="businessName" autoComplete="organization" maxLength={120} required /></label>
      <label className="bw-field">Phone number<input name="phone" type="tel" autoComplete="tel" maxLength={40} required /></label>
    </div>
    <div hidden aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <label className="bw-check"><input name="consent" type="checkbox" required /><span>I agree that BridgeWay Refer may contact me about this request. Please do not include patient information.</span></label>
    <p className="bw-form-note bw-contact-privacy">Read our <a href="/privacy">privacy notice</a> before submitting.</p>
    <button className="bw-btn bw-btn-primary bw-btn-lg" disabled={busy}>{busy ? "Sending…" : "Request a walkthrough"}</button>
    {error && <p className="bw-form-alert" role="alert">{error}</p>}
  </form>;
}
