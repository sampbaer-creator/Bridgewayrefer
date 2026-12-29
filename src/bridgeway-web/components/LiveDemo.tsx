"use client";
import { ArrowRight, LayoutDashboard, ListChecks } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { materialById } from "../lib/card-materials";
import { clearLiveDemo, DEFAULT_DEMO_CARD, readDemoCard, type DemoCard } from "../lib/demo-card";
import { DEMO_CARD_PATH, DEMO_PATH, DEMO_SETUP_PATH } from "../lib/demo";
import NfcCard from "./NfcCard";
import NfcCardDesigner from "./NfcCardDesigner";
import styles from "./LiveDemo.module.css";

type Card = { id: string; partnerName: string };

/** What a salesperson shows a customer, in person or on a shared screen. Prices and discounts stay on the sales page. */
export default function LiveDemo() {
  const [cards, setCards] = useState<Card[]>([]), [design, setDesign] = useState<DemoCard>(DEFAULT_DEMO_CARD);
  useEffect(() => {
    setDesign(readDemoCard());
    void api<{ cards: Card[] }>("/api/staff/cards").then(result => setCards(result.cards));
  }, []);
  const changeDesign = useCallback((card: DemoCard) => setDesign(card), []);

  return <>
    <aside className="demo-banner" aria-label="About this demo">
      <p><strong>Demo.</strong> Sample data only. Nothing is sent to an office.</p>
      <nav aria-label="Demo"><button type="button" onClick={() => { clearLiveDemo(); window.location.reload(); }}>Start over</button></nav>
    </aside>
    <main id="main-content" className={`bw-page ${styles.page}`}>
      <section aria-labelledby="live-title">
        <h1 id="live-title">Tap a card to send a referral</h1>
        <p className={styles.intro}>Each referring partner gets their own card. Pick one to open the form their patient or customer would see.</p>
        <ul className={styles.cards}>
          {cards.map(card => <li key={card.id}><a href={`${DEMO_CARD_PATH}?card=${encodeURIComponent(card.id)}`} aria-label={`Tap the ${card.partnerName} card`}>
            <NfcCard material={materialById(design.material).id} name={design.name} logo={design.logo} partner={card.partnerName} side="back" size="medium" />
            <span>{card.partnerName}<ArrowRight size={16} aria-hidden="true" /></span>
          </a></li>)}
        </ul>
      </section>
      <section className={styles.next} aria-label="More to show">
        <a href={`${DEMO_PATH}#overview`}><LayoutDashboard size={24} aria-hidden="true" /><span><b>Open the dashboard</b>See requests, follow-ups and which partners send the most.</span></a>
        <a href={DEMO_SETUP_PATH}><ListChecks size={24} aria-hidden="true" /><span><b>See how setup works</b>Sign in, check the details, and pick the cards.</span></a>
      </section>
      <section className={styles.design} aria-labelledby="design-title">
        <h2 id="design-title">Put your business on the card</h2>
        <p>Add a name and logo. The cards, form and dashboard in this demo will use them.</p>
        <NfcCardDesigner onChange={changeDesign} />
      </section>
    </main>
  </>;
}
