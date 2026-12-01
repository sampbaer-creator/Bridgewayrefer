"use client";

import { useState } from "react";
import { Check, Contact, Radio } from "lucide-react";

const stages = [
  { label: "Tap", title: "Open the referral form" },
  { label: "Submit", title: "Share contact details" },
  { label: "Follow up", title: "Give the referral an owner" },
];

export default function ReferralMotion({ audience = "general" }: { audience?: "general" | "healthcare" | "trades" }) {
  const [step, setStep] = useState(0);
  const source = audience === "trades" ? "Oakline Plumbing" : "Meadow Clinic";
  const copy = [
    audience === "trades" ? "The homeowner scans the card from their plumber to open your service request form." : "A partner hands over your card. A tap or QR scan opens your branded form in the browser.",
    "Jordan shares a name, email, and phone number and agrees to be contacted.",
    "The receiving team sees who made the referral, assigns the follow-up, and records the outcome.",
  ];

  return <section className="handoff referral-story">
    <div><h2>One tap starts the handoff.</h2>
      <p>See how an introduction becomes a referral your team can follow up on.</p>
      <div className="referral-step-controls" role="group" aria-label="Referral walkthrough steps">
        {stages.map((stage, index) => <button type="button" key={stage.label} aria-pressed={step === index} onClick={() => setStep(index)}>{stage.label}</button>)}
      </div>
    </div>
    <div className="referral-story-panel" aria-live="polite">
      <div key={step} className="referral-story-beat">
        <small>Example referral</small>
        {step === 0 ? <div className="referral-example-row"><Radio aria-hidden="true" /><span><strong>{source}</strong><br />Partner referral card</span></div>
          : step === 1 ? <div className="referral-example-row"><Contact aria-hidden="true" /><span><strong>Jordan Lee</strong><br />Contact details submitted</span></div>
          : <div className="referral-example-row"><Check aria-hidden="true" /><span><strong>Jordan Lee · Assigned to Alex</strong><br />Referred by {source}</span></div>}
        <h3>{stages[step].title}</h3><p>{copy[step]}</p>
      </div>
    </div>
  </section>;
}
