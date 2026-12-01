"use client";

import { useRef, useState } from "react";
import { ArrowRight, Check, Contact, Radio, RotateCcw } from "lucide-react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

const stages = [
  { label: "Tap", title: "Open the referral form", detail: "A tap or QR scan opens your branded form in the browser." },
  { label: "Submit", title: "Share contact details", detail: "Jordan shares contact details and agrees to a follow-up." },
  { label: "Follow up", title: "Give the referral an owner", detail: "The receiving office sees the source and assigns the follow-up." },
];

const routeX = ["22%", "51%", "78%"];
const routeY = ["24%", "45%", "69%"];

export default function ReferralMotion({ audience = "general", id }: { id?: string; audience?: "general" | "healthcare" | "trades" }) {
  const [step, setStep] = useState(0);
  const [flight, setFlight] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "end start"] });
  const cardY = useTransform(scrollYProgress, [0, 1], [10, -12]);
  const phoneY = useTransform(scrollYProgress, [0, 1], [15, -8]);
  const inboxY = useTransform(scrollYProgress, [0, 1], [20, -7]);
  const source = audience === "trades" ? "Oakline Plumbing" : "Meadow Clinic";

  function replay() {
    setStep(reducedMotion ? 2 : 0);
    setPlaying(!reducedMotion);
    setFlight(value => value + 1);
  }

  return <section id={id} className="handoff referral-story" aria-label="Referral walkthrough">
    <div className="referral-story-copy">
      <h2>One tap starts the handoff.</h2>
      <p>From your partner’s card to your team’s inbox.</p>
      <div className="referral-step-controls" role="group" aria-label="Referral walkthrough steps">
        {stages.map((item, index) => <button type="button" key={item.label} aria-pressed={step === index} onClick={() => {
          setPlaying(false);
          setStep(index);
        }}>{item.label}</button>)}
      </div>
      <div className="referral-story-beat" key={step}>
        <h3>{stages[step].title}</h3>
        <p>{stages[step].detail}</p>
      </div>
      <span className="sr-only" role="status">{stages[step].title}. {stages[step].detail}</span>
    </div>
    <div className="referral-story-panel">
      <div className="referral-stage" ref={stage} aria-hidden="true">
        <motion.div className="demo-card" style={{ y: reducedMotion ? 0 : cardY }}>
          <Radio size={22} />
          <strong>BridgeWay</strong>
          <span>NFC referral card</span>
        </motion.div>
        <motion.div className="demo-phone" style={{ y: reducedMotion ? 0 : phoneY }}>
          <div className="demo-phone-island" />
          <Contact size={20} />
          <strong>Referral form</strong>
          <span>{source}</span>
          <div className="demo-field">{step > 0 ? "Jordan Lee" : "Your name"}</div>
          <div className="demo-field">Contact details</div>
          <div className="demo-submit">{step > 0 ? "Submitted" : "Send referral"}</div>
        </motion.div>
        <motion.div className="demo-inbox" style={{ y: reducedMotion ? 0 : inboxY }}>
          <strong>Referral inbox</strong>
          <motion.div className="demo-inbox-row" key={step === 2 ? "assigned" : "waiting"}
            initial={reducedMotion ? false : { opacity: 0.6, y: 4 }}
            animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
            <span>{step === 2 ? "Jordan Lee" : "New referrals"}</span>
            <small>{step === 2 ? "Assigned to Alex" : "Awaiting referral"}</small>
          </motion.div>
        </motion.div>
        <motion.div key={flight} className="demo-flight" initial={playing ? { x: routeX[0], y: routeY[0] } : false}
          animate={{
            x: playing ? routeX : routeX[step],
            y: playing ? routeY : routeY[step],
          }}
          transition={reducedMotion ? { duration: 0 } : playing
            ? { duration: 1.55, times: [0, 0.48, 1], ease: "easeInOut" }
            : { type: "spring", visualDuration: 0.3, bounce: 0 }}
          onUpdate={latest => {
            if (playing && step === 0 && Number.parseFloat(String(latest.x)) >= 51) setStep(1);
          }}
          onAnimationComplete={() => {
            if (!playing) return;
            setStep(2);
            setPlaying(false);
          }}>
          <span>{step === 2 ? <Check size={16} /> : <ArrowRight size={16} />}</span>
        </motion.div>
      </div>
      <div className="demo-caption">
        <small>Example referral</small>
        <button type="button" onClick={replay}><RotateCcw size={16} aria-hidden="true" /> Play handoff</button>
      </div>
    </div>
  </section>;
}
