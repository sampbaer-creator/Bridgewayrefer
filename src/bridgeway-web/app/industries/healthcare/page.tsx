import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "next/link";
import { pageMetadata } from "../../../lib/seo";
import BridgePhoto from "../../../components/BridgePhoto";
import NfcCard from "../../../components/NfcCard";
import WalkthroughLink from "../../../components/WalkthroughLink";
import product from "../../../components/ProductPages.module.css";
import styles from "./healthcare.module.css";

export const metadata = pageMetadata("Healthcare Referral Management Software for Practices", "Track patient referrals from referring offices. Use digital referral cards, see who sent each patient request, and assign follow-up for dental, orthodontic and specialty practices.", "/industries/healthcare");

const steps = [
  { title: "Share a card", detail: "Give the offices that refer to you NFC cards with your practice’s name." },
  { title: "Make an introduction", detail: "A patient taps the card to open your branded form and request a call." },
  { title: "Follow up with care", detail: "Your team sees which office referred the patient and can assign the next call." },
];

export default function Page() {
  return <main className={`${product.page} ${styles.page}`} id="main-content">
    <header className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={product.kicker}>For dental and specialty practices</p>
        <h1>From one practice <em>to the next.</em></h1>
        <p>Turn an in-person referral into a request your team can follow up on. A patient taps your branded card, and you see who sent them.</p>
        <div className={styles.actions}>
          <WalkthroughLink className={styles.primary} />
          <a className={styles.textLink} href="#referral-demo">How referrals work <ArrowDown size={16} aria-hidden="true" /></a>
        </div>
      </div>

      <div className={styles.heroVisual}>
        <div className={styles.photograph}>
          <BridgePhoto photo="bridge-home" alt="A suspension bridge over calm water at sunset" />
        </div>
        <Link className={styles.cardLink} href="/how-it-works/nfc-cards#designer" aria-label="Design your NFC referral card">
          <NfcCard material="metal" name="Juniper Dental Studio" size="large" />
        </Link>
      </div>
    </header>

    <section className={styles.workflow} id="referral-demo" aria-labelledby="workflow-title">
      <div className={styles.workflowIntro}>
        <h2 id="workflow-title">How a referral reaches your team</h2>
        <Link className={styles.textLink} href="/how-it-works/nfc-cards#designer">Try the card designer <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      <ol className={styles.steps}>
        {steps.map((step, index) => <li key={step.title}>
          <span className={styles.stepNumber} aria-hidden="true">0{index + 1}</span>
          <h3>{step.title}</h3>
          <p>{step.detail}</p>
        </li>)}
      </ol>
    </section>

    <section className={styles.close} aria-labelledby="pilot-title">
      <div>
        <h2 id="pilot-title">Start with five referring offices.</h2>
        <p>Pick five practices you already work with. Give each one a card and see which introductions lead to a scheduled next step.</p>
      </div>
      <WalkthroughLink className={styles.primary} />
    </section>
  </main>;
}
