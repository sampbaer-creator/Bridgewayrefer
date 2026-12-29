"use client";
import { useEffect, useState } from "react";
import { DEMO_CARD_PATH, LIVE_DEMO_PATH, SALES_PRACTICE_PATH } from "../lib/demo";
import { CopyButton } from "./CopyButton";

/** For salespeople: start the live demo, and the address a sample NFC card should open. */
export default function SalesDemoPanel({ practice = false }: { practice?: boolean }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const cardLink = origin + DEMO_CARD_PATH;
  return <section className="card sales-demo" aria-labelledby="sales-demo-title">
    <div>
      <h2 id="sales-demo-title">Show a customer</h2>
      <p className="muted">Tap a card, send the form, and watch the request arrive in the dashboard. It uses sample data, so you can’t break anything.</p>
      <div className="sales-demo-actions">
        <a className="admin-primary-action" href={LIVE_DEMO_PATH}>Start the live demo</a>
        {!practice && <a className="sales-demo-link" href={SALES_PRACTICE_PATH}>Practice sending a setup link</a>}
      </div>
    </div>
    <div>
      <h3>Using a real sample card?</h3>
      <p className="muted">Save this link to the card with any NFC writing app. Tapping it opens the sample form on your phone.</p>
      <div className="sales-demo-card-link">
        <input readOnly value={cardLink} aria-label="Sample card link" onFocus={event => event.currentTarget.select()} />
        <CopyButton value={cardLink} label="Copy" name="Copy sample card link" copiedName="Sample card link copied" />
      </div>
    </div>
  </section>;
}
