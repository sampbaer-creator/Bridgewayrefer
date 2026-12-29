"use client";
import { useEffect, useState } from "react";
import { startLiveDemo } from "../lib/demo-card";
import { DEMO_CARD_PATH, DEMO_PATH, LIVE_DEMO_PATH } from "../lib/demo";
import { CopyButton } from "./CopyButton";

/** For salespeople: open the demo dashboard with the customer's name on it, and the address a sample NFC card should open. */
export default function SalesDemoPanel() {
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const cardLink = origin + DEMO_CARD_PATH;
  return <div className="v3-screen-pair sales-demo">
    <section className="v3-screen-panel" aria-labelledby="sales-demo-title">
      <h2 id="sales-demo-title">Show a customer the dashboard</h2>
      <p className="muted">Open a sample dashboard with their name on it. A guided tour explains each part.</p>
      <form onSubmit={event => {
        event.preventDefault();
        startLiveDemo(String(new FormData(event.currentTarget).get("customer") ?? ""));
        window.location.assign(DEMO_PATH + "?tour=1#inbox");
      }}>
        <label>Customer’s business name (optional)<input name="customer" maxLength={40} autoComplete="off" /></label>
        <button className="primary">Open demo dashboard</button>
      </form>
    </section>
    <section className="v3-screen-panel" aria-labelledby="sales-card-title">
      <h2 id="sales-card-title">Tap a card</h2>
      <p className="muted">Show how a patient taps a card, sends the form, and the referral arrives.</p>
      <a className="secondary" href={LIVE_DEMO_PATH}>Open the card demo</a>
      <h3>Using a real sample card?</h3>
      <p className="muted">Save this link to the card with any NFC writing app. Tapping it opens the sample form on your phone.</p>
      <div className="sales-demo-card-link">
        <input readOnly value={cardLink} aria-label="Sample card link" onFocus={event => event.currentTarget.select()} />
        <CopyButton value={cardLink} label="Copy" name="Copy sample card link" copiedName="Sample card link copied" />
      </div>
    </section>
  </div>;
}
