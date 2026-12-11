"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Pause, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import NfcCard from "./NfcCard";
import DashboardFrame from "./DashboardFrame";
import { useReducedMotionPreference } from "../lib/reduced-motion";
import { DEFAULT_DEMO_CARD, partnerName, readDemoCard, type DemoCard, type DemoEvent, type DemoMessage } from "../lib/sample-dashboard";
import { trackEvent } from "../lib/analytics";
import phone from "./HomepageExperience.module.css";
import styles from "./ProductTour.module.css";

const PARTNER = partnerName("p-canyon");
const steps = [
  { title: "A partner hands out your card", text: `${PARTNER} keeps a stack of your cards at their front desk.` },
  { title: "A customer taps it", text: "Your branded referral form opens in their phone's browser. No app to download." },
  { title: "They send the referral", text: "They share how to reach them and agree to be contacted." },
  { title: "It lands in your dashboard", text: `Totals update, ${PARTNER} gets the credit, and the referral joins your follow-up queue.` },
];
const healthcareSteps = [
  { title: "A dentist hands over your card", text: `${PARTNER} gives a patient your NFC card at the front desk.` },
  { title: "The patient taps the card", text: "Your practice’s branded referral form opens on their phone." },
  { title: "The patient requests a call", text: "They share how to reach them and agree to be contacted." },
  { title: "Your coordinator sees the referral", text: "The request arrives in the dashboard with the referring office attached." },
];
const STEP_MS = 3200;

/**
 * One referral from card to dashboard. It plays by itself while on screen; any control the
 * visitor uses takes over and autoplay stays off until they press Play. The dashboard is the
 * same sample workspace as /how-it-works/dashboard and receives the demo referral by message.
 */
export default function ProductTour({ healthcare = false }: { healthcare?: boolean }) {
  const tourSteps = healthcare ? healthcareSteps : steps;
  const reduced = useReducedMotionPreference();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const [card, setCard] = useState<DemoCard>(DEFAULT_DEMO_CARD);
  const [dashboardReady, setDashboardReady] = useState(false);
  const [run, setRun] = useState(1);
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const sentFor = useRef(0);

  useEffect(() => { setCard(readDemoCard()); }, []);
  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);

  useEffect(() => {
    const node = root.current;
    if (!node || typeof IntersectionObserver !== "function") { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .3 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Autoplay advances only while visible and playing, and stops on the last step instead of looping.
  useEffect(() => {
    if (!playing || !visible || reduced || step >= tourSteps.length - 1) return;
    const timer = window.setTimeout(() => setStep(value => value + 1), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, visible, reduced, step, tourSteps.length]);
  useEffect(() => { if (step === tourSteps.length - 1) setPlaying(false); }, [step, tourSteps.length]);

  const send = useCallback((message: DemoMessage) => {
    frame.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  // Reaching the last step delivers the referral once per run.
  useEffect(() => {
    if (step !== tourSteps.length - 1 || !dashboardReady || sentFor.current === run) return;
    sentFor.current = run;
    send({ type: "bw-demo", action: "view", view: "overview" });
    send({ type: "bw-demo", action: "add-referral", sequence: run });
    trackEvent("demo_referral_complete", { placement: "product_tour" });
  }, [step, dashboardReady, run, send, tourSteps.length]);

  const onDemoEvent = useCallback((event: DemoEvent["event"]) => { if (event === "ready") setDashboardReady(true); }, []);

  const choose = (index: number) => { setPlaying(false); setStep(index); };
  const reset = () => {
    send({ type: "bw-demo", action: "reset" });
    sentFor.current = 0;
    setRun(value => value + 1);
    setStep(0);
    setPlaying(!reduced);
  };

  return <section ref={root} className={styles.tour} aria-labelledby="tour-title">
    <div className={styles.head}>
      <div>
        <p className={styles.kicker}>Follow one referral</p>
        <h2 id="tour-title">{healthcare ? "From the front desk." : "One tap."}<br /><em>{healthcare ? "To your follow-up inbox." : "One connected workspace."}</em></h2>
      </div>
      <div className={styles.controls}>
        <button type="button" onClick={() => setPlaying(value => step >= tourSteps.length - 1 ? false : !value)} disabled={step >= tourSteps.length - 1}
          aria-label={playing ? "Pause the tour" : "Play the tour"}>
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}<span>{playing ? "Pause" : "Play"}</span>
        </button>
        <button type="button" onClick={reset}><RotateCcw size={16} aria-hidden="true" /><span>Reset</span></button>
      </div>
    </div>

    <ol className={styles.steps}>
      {tourSteps.map((item, index) => <li key={item.title}>
        <button type="button" aria-current={step === index ? "step" : undefined} data-done={index < step || undefined} onClick={() => choose(index)}>
          <span className={styles.stepNumber}>{index < step ? <Check size={13} aria-hidden="true" /> : `0${index + 1}`}</span>
          <span><b>{item.title}</b><small>{item.text}</small></span>
          {step === index && playing && !reduced && <span className={styles.progress} key={`${run}-${index}`} aria-hidden="true" />}
        </button>
      </li>)}
    </ol>
    <p className="sr-only" aria-live="polite">Step {step + 1} of {tourSteps.length}: {tourSteps[step].title}</p>

    <div className={styles.stage}>
      <div className={styles.cardSide} data-active={step <= 1 || undefined}>
        <NfcCard material={card.material === "metal" ? "metal" : "wood"} name={card.name} logo={card.logo} partner={PARTNER} side={step === 0 ? "front" : "back"} size="medium" />
        <p className={styles.stageLabel}>{card.name}&apos;s card, assigned to {PARTNER}</p>
      </div>

      <svg className={styles.beam} viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true" data-on={step >= 1 || undefined}>
        <path d="M2 30 C 60 0, 140 60, 198 30" />
      </svg>

      <div className={styles.phoneSide} data-active={(step >= 1 && step <= 2) || undefined}>
        <div className={phone.phoneFrame}>
          <div className={phone.phoneIsland} aria-hidden="true" />
          <div className={phone.phoneStatus} aria-hidden="true"><span>9:41</span><span>●●●  ▰</span></div>
          <AnimatePresence mode="wait" initial={false}>
            {step === 0 ? <motion.div key="idle" className={`${phone.phoneScreen} ${styles.phoneIdle}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className={phone.phoneText}>Waiting for a tap…</p>
            </motion.div>
            : step < 3 ? <motion.div key="form" className={phone.phoneScreen} initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <span className={styles.formBrand}>
                {card.logo ? <img src={card.logo} alt="" /> : <span className={styles.formMonogram} aria-hidden="true">{card.name.split(/\s+/).slice(0, 2).map(w => w[0]).join("")}</span>}
                <b>{card.name}</b>
              </span>
              <p className={phone.phoneKicker}>REFERRED BY {PARTNER.toUpperCase()}</p>
              <span className={phone.phoneField}>Name<span className={styles.fakeInput}>Alex G.</span></span>
              <span className={phone.phoneField}>Best way to reach you<span className={styles.fakeInput}>Phone call</span></span>
              <span className={styles.consent}><Check size={10} aria-hidden="true" /> I agree to be contacted</span>
              <span className={phone.phoneButton} data-pressed={step === 2 || undefined}>{step === 2 ? "Sending…" : "Send referral"}</span>
            </motion.div>
            : <motion.div key="sent" className={phone.phoneScreen} initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className={phone.phoneSentIcon}><Check size={23} aria-hidden="true" /></div>
              <p className={phone.phoneKicker}>REFERRAL SENT</p>
              <h3>Thank you,<br /><em>Alex.</em></h3>
              <p className={phone.phoneText}>{card.name} will be in touch soon.</p>
            </motion.div>}
          </AnimatePresence>
        </div>
        <p className={styles.stageLabel}>The customer&apos;s phone</p>
      </div>
    </div>

    <div className={styles.dashboard} data-active={step === 3 || undefined}>
      <div className={styles.dashboardHead}>
        <p className={styles.stageLabel}>{card.name}&apos;s dashboard</p>
        <AnimatePresence>{step === 3 && <motion.p className={styles.arrived} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          <Check size={14} aria-hidden="true" /> New referral from Alex G., credited to {PARTNER}
        </motion.p>}</AnimatePresence>
      </div>
      <DashboardFrame ref={frame} tall={false} onDemoEvent={onDemoEvent} title="Sample dashboard that receives the tour's demo referral" />
      <p className={styles.caption}>Interactive demo with sample data. The referral above is simulated: nothing is sent or stored.</p>
    </div>
  </section>;
}
