"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ClipboardList, Inbox, Radio } from "lucide-react";
import { useReducedMotion } from "motion/react";

const stages = [
  { label: "Tap", title: "Open the referral form", detail: "Tapping the NFC card opens your branded form in the browser." },
  { label: "Submit", title: "Share contact details", detail: "Jordan shares contact details and agrees to a follow-up." },
  { label: "Follow up", title: "Give the referral an owner", detail: "The receiving office sees the source and can assign the follow-up." },
];

export default function ReferralMotion({ audience = "general", hero = false }: {
  audience?: "general" | "healthcare" | "dental" | "trades";
  hero?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [assigned, setAssigned] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const trades = audience === "trades";
  const partner = trades ? "Oakline Plumbing" : audience === "dental" ? "Meadow Family Dental" : "Meadow Clinic";
  const service = trades ? "Water heater repair" : audience === "dental" ? "Endodontic consultation" : "New consultation";
  const office = trades ? "Service desk" : audience === "dental" ? "Specialist front desk" : "Receiving office";

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    const updateVisibility = () => setPageVisible(!document.hidden);
    observer.observe(element);
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  const running = visible && pageVisible && !paused && reducedMotion === false;
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      setAssigned(false);
      setStep((step + 1) % stages.length);
    }, [1800, 2200, 5000][step]);
    return () => window.clearTimeout(timer);
  }, [running, step]);

  function selectStep(index: number) {
    setPaused(true);
    setStep(index);
    setAssigned(false);
  }

  return <section className={hero ? "handoff referral-story referral-story-hero" : "handoff referral-story"} aria-label="Referral walkthrough">
    <div className="referral-story-copy">
      <h2>One tap starts the handoff.</h2>
      <p>From your partner’s card to your team’s inbox.</p>
      <div className="referral-step-controls" role="group" aria-label="Referral walkthrough steps">
        {stages.map((item, index) => <button type="button" key={item.label} aria-pressed={step === index} onClick={() => selectStep(index)}>{item.label}</button>)}
      </div>
      <div className="referral-story-beat" key={step}>
        <h3>{stages[step].title}</h3>
        <p>{stages[step].detail}</p>
      </div>
      <span className="sr-only" role="status">{assigned ? "Example referral assigned to you." : paused ? stages[step].title : ""}</span>
    </div>
    <div className="referral-story-panel">
      <div className="bw-handoff-stage" ref={stage} data-step={step} data-running={running}>
        <div className="bw-handoff-source">
          <div className="bw-physical-card">
            <img src="/brand-mark-square.png" alt="" width={24} height={24} />
            <Radio size={19} aria-hidden="true" />
            <strong>BridgeWay</strong><span>NFC referral card</span>
          </div>
        </div>
        <article className="bw-handoff-card bw-handoff-form">
          <h3><ClipboardList size={17} aria-hidden="true" /> Referral form</h3>
          <dl><div><dt>Name</dt><dd>Jordan Lee</dd></div>
            <div><dt>Service</dt><dd><mark>{service}</mark></dd></div>
            <div><dt>Partner</dt><dd><mark>{partner}</mark></dd></div></dl>
          <span className="bw-handoff-state">{step > 0 ? <><Check size={14} aria-hidden="true" /> Submitted</> : "Ready to submit"}</span>
        </article>
        <span className="bw-handoff-connector" aria-hidden="true" />
        <article className="bw-handoff-card bw-handoff-inbox">
          <h3><Inbox size={17} aria-hidden="true" /> Staff queue</h3>
          <div className="demo-inbox-row" data-received={step === 2}>
            {step === 2 ? <><strong>Jordan Lee</strong><small>{partner} · {office}</small>
              <span className="bw-handoff-state" key={String(assigned)}>{assigned ? <><Check size={14} aria-hidden="true" /> Assigned</> : "New"}</span></>
              : <small>Waiting for a referral</small>}
          </div>
          <button type="button" aria-disabled={step < 2 || assigned} onClick={() => {
            if (step === 2 && !assigned) { setPaused(true); setAssigned(true); }
          }}>Assign to me</button>
        </article>
      </div>
      <div className="demo-caption">
        <small>Example referral</small>
        {!reducedMotion && <button type="button" onClick={() => setPaused(value => !value)}>{paused ? "Resume animation" : "Pause animation"}</button>}
      </div>
    </div>
  </section>;
}
