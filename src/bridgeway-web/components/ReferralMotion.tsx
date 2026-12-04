"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ClipboardList, Inbox, Radio, RotateCcw } from "lucide-react";

const stages = [
  { label: "Tap", title: "Open the referral form", detail: "Tapping the NFC card opens your branded form in the browser." },
  { label: "Submit", title: "Share contact details", detail: "Jordan shares contact details and agrees to a follow-up." },
  { label: "Follow up", title: "Give the referral an owner", detail: "The receiving office sees the source and can assign the follow-up." },
];

export default function ReferralMotion({ audience = "general" }: { audience?: "general" | "healthcare" | "trades" }) {
  const [step, setStep] = useState(0);
  const [run, setRun] = useState<number | null>(null);
  const [assigned, setAssigned] = useState(false);
  const [paused, setPaused] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const interacted = useRef(false);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const trades = audience === "trades";
  const partner = trades ? "Oakline Plumbing" : "Meadow Clinic";
  const service = trades ? "Water heater repair" : audience === "healthcare" ? "Orthodontic consultation" : "New consultation";
  const office = trades ? "Service desk" : "Receiving office";

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (run === null || paused) return;
    if (reducedMotion) {
      setStep(2);
      setRun(null);
      return;
    }
    const submit = window.setTimeout(() => setStep(1), 650);
    const receive = window.setTimeout(() => {
      setStep(2);
      setRun(null);
    }, 1900);
    return () => {
      window.clearTimeout(submit);
      window.clearTimeout(receive);
    };
  }, [run, reducedMotion, paused]);

  function selectStep(index: number) {
    setRun(null);
    setStep(index);
    setAssigned(false);
  }

  function replay() {
    setAssigned(false);
    setStep(reducedMotion ? 2 : 0);
    setRun(previous => reducedMotion ? null : (previous ?? 0) + 1);
  }

  useEffect(() => {
    const element = stage.current;
    if (!element || reducedMotion !== false || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      if (!interacted.current) setRun(previous => previous ?? 1);
    }, { threshold: 0.35 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [reducedMotion]);

  function rememberInteraction() {
    interacted.current = true;
  }

  return <section className="handoff referral-story" aria-label="Referral walkthrough">
    <div className="referral-story-copy">
      <h2>One tap starts the handoff.</h2>
      <p>From your partner’s card to your team’s inbox.</p>
      <div className="referral-step-controls" role="group" aria-label="Referral walkthrough steps">
        {stages.map((item, index) => <button type="button" key={item.label} aria-pressed={step === index} onClick={() => {
          rememberInteraction();
          selectStep(index);
        }}>{item.label}</button>)}
      </div>
      <div className="referral-story-beat" key={step}>
        <h3>{stages[step].title}</h3>
        <p>{stages[step].detail}</p>
      </div>
      <span className="sr-only" role="status">{assigned ? "Example referral assigned to you." : stages[step].title + ". " + stages[step].detail}</span>
    </div>
    <div className="referral-story-panel">
      <div className="bw-handoff-stage" ref={stage} data-step={step}>
        <div className="bw-handoff-source"><Radio size={16} aria-hidden="true" /><strong>NFC referral card</strong><span>{partner}</span></div>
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
            rememberInteraction();
            if (step === 2) setAssigned(true);
          }}>Assign to me</button>
        </article>
      </div>
      <div className="demo-caption">
        <small>Example referral</small>
        <button type="button" disabled={run === null} onClick={() => setPaused(value => !value)} aria-pressed={paused}>{paused ? "Resume animation" : "Pause animation"}</button>
        <button type="button" onClick={() => { interacted.current = false; setPaused(false); replay(); }}><RotateCcw size={16} aria-hidden="true" /> Replay</button>
      </div>
    </div>
  </section>;
}
