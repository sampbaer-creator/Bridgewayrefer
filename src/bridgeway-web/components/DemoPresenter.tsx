"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DEMO_PATH, DEMO_SETUP_PATH, LIVE_DEMO_PATH } from "../lib/demo";
import { clearLiveDemo } from "../lib/demo-card";
import { sendSampleReferral, tourSteps } from "../lib/demo-tour";

const referralPanel = () => document.querySelector<HTMLDialogElement>("dialog.referral-detail-panel[open]");

/**
 * The bar above the dashboard demo and its guided tour. The dashboard underneath is the real one and stays usable, so
 * the tour only moves between sections, opens a referral and outlines what it is talking about.
 */
export default function DemoPresenter() {
  const [step, setStep] = useState<number | null>(null), [news, setNews] = useState("");
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const current = step === null ? null : tourSteps[step];

  useEffect(() => {
    const node = document.createElement("div");
    document.body.append(node); setHost(node);
    const params = new URLSearchParams(window.location.search);
    if (params.has("tour")) {
      params.delete("tour");
      window.history.replaceState(window.history.state, "", DEMO_PATH + (params.size ? "?" + params : "") + window.location.hash);
      setStep(0);
    }
    return () => node.remove();
  }, []);

  useEffect(() => {
    if (!current || !host) return;
    let spotted: Element | null = null, opened = false, tries = 0;
    if (!current.opensReferral) document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach(dialog => {
      const close = dialog.querySelector<HTMLButtonElement>(".referral-panel-heading button");
      if (close) close.click(); else dialog.close();
    });
    if (window.location.hash !== "#" + current.section) window.location.hash = current.section;
    const place = () => {
      tries += 1;
      const panel = referralPanel();
      if (current.opensReferral && !panel && !opened) {
        const first = document.querySelector<HTMLButtonElement>('.bw-board-column[data-column="todo"] .bw-board-card, .bw-board-card, .staff-inline-detail-toggle');
        if (first) { opened = true; first.click(); }
      }
      // Only what is inside an open dialog can be clicked, so the tour moves into the referral panel with it.
      const home = panel && !panel.classList.contains("is-closing") ? panel : document.body;
      if (host.parentElement !== home) { home.append(host); if (tries < 8) next.current?.focus({ preventScroll: true }); }
      const target = document.querySelector(current.target);
      if (target && target !== spotted) {
        spotted?.removeAttribute("data-demo-spot");
        target.setAttribute("data-demo-spot", "");
        // Later replacements of the same part of the page keep the outline without moving the page.
        if (!spotted) target.scrollIntoView({ block: "start", behavior: "instant" });
        spotted = target;
      }
    };
    place();
    const timer = window.setInterval(place, 150);
    return () => { window.clearInterval(timer); spotted?.removeAttribute("data-demo-spot"); };
  }, [current, host]);

  const end = useCallback(() => { setStep(null); setNews(""); if (host) document.body.append(host); }, [host]);
  const go = (to: number) => { setNews(""); setStep(to); };
  const send = () => { window.location.hash = "inbox"; setNews(sendSampleReferral()); };
  const last = step === tourSteps.length - 1;

  return <>
    <aside className="demo-banner" aria-label="About this demo">
      <p><strong>Demo.</strong> Sample data only. Click anything.</p>
      <nav aria-label="Demo">
        <button type="button" onClick={() => step === null ? go(0) : end()}>{step === null ? "Guided tour" : "End tour"}</button>
        <button type="button" onClick={send}>New referral</button>
        <a href={LIVE_DEMO_PATH}>Tap a card</a>
        <button type="button" onClick={() => { clearLiveDemo({ keepCard: true }); window.location.assign(DEMO_PATH); }}>Start over</button>
      </nav>
    </aside>
    {host && createPortal(<>
      {current && step !== null ? <section id="demo-tour" aria-labelledby="demo-tour-title">
        <header><span>{step + 1} of {tourSteps.length}</span><button type="button" onClick={end}>End tour</button></header>
        <div aria-live="polite">
          <h2 id="demo-tour-title">{current.title}</h2>
          <p>{current.body}</p>
          {current.tryIt && <p><strong>Try it:</strong> {current.tryIt}</p>}
          {current.sendsReferral && (news ? <p className="demo-tour-news">{news}</p> : <button type="button" className="demo-tour-send" onClick={send}>Send a sample referral</button>)}
        </div>
        <footer>
          {step > 0 && <button type="button" className="demo-tour-back" onClick={() => go(step - 1)}>Back</button>}
          {last ? <a className="demo-tour-next" href={DEMO_SETUP_PATH}>See how setup works</a>
            : <button ref={next} type="button" className="demo-tour-next" onClick={() => go(step + 1)}>Next</button>}
        </footer>
      </section> : news && <div id="demo-tour" className="is-news" role="status"><p className="demo-tour-news">{news}</p><button type="button" onClick={() => setNews("")}>Close</button></div>}
    </>, host)}
  </>;
}
