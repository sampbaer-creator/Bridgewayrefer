"use client";
import { useEffect, useState } from "react";
import { api, type PublicConfig } from "../lib/api";
import { DEMO_PATH, DEMO_REQUEST_SENT, LIVE_DEMO_PATH } from "../lib/demo";
import PatientForm from "./PatientForm";
import styles from "./LiveDemo.module.css";

const sample: Record<string, string> = { firstName: "Alex", lastName: "Morgan", email: "alex.morgan@example.com", phone: "(555) 010-0142", serviceType: "New patient exam", notes: "Afternoons work best." };

/** The real referral form, opened by a sample card. lib/demo-api.ts keeps what is typed on this device. */
export default function DemoReferralForm() {
  const [config, setConfig] = useState<PublicConfig>(), [code, setCode] = useState(""), [sent, setSent] = useState(false);
  useEffect(() => {
    const card = new URLSearchParams(window.location.search).get("card") ?? "";
    void api<PublicConfig>(`/api/staff/cards/${encodeURIComponent(card || "sample")}/preview`).then(found => { setCode(card || "sample"); setConfig(found); });
    const arrived = () => setSent(true);
    window.addEventListener(DEMO_REQUEST_SENT, arrived);
    return () => window.removeEventListener(DEMO_REQUEST_SENT, arrived);
  }, []);
  function fill() {
    const form = document.querySelector<HTMLFormElement>("#referral-form");
    if (!form) return;
    for (const [name, value] of Object.entries(sample)) (form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement).value = value;
    (form.elements.namedItem("consent") as HTMLInputElement).checked = true;
    form.querySelector<HTMLButtonElement>("button[type=submit]")?.focus();
  }
  return <>
    <aside className="demo-banner" aria-label="About this demo">
      <p><strong>Demo form.</strong> Nothing is sent to an office. Please don’t enter real patient details.</p>
      <nav aria-label="Demo">{!sent && config && <button type="button" onClick={fill}>Fill in a sample</button>}<a href={LIVE_DEMO_PATH}>Back to the cards</a></nav>
    </aside>
    {config && <PatientForm config={config} code={code} />}
    {sent && <div className={styles.arrived} role="status">
      <p>The office has it now.</p>
      <a className="bw-btn bw-btn-primary" href={`${DEMO_PATH}#inbox`}>See it in the dashboard</a>
    </div>}
  </>;
}
