import PublicClosing from "../../../components/PublicClosing";
import PublicFaq from "../../../components/PublicFaq";
import { publicFaqs } from "../../../lib/public-faqs";
import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "next/link";
import { pageMetadata } from "../../../lib/seo";
import BridgePhoto from "../../../components/BridgePhoto";
import NfcCard from "../../../components/NfcCard";
import WalkthroughLink from "../../../components/WalkthroughLink";
import product from "../../../components/ProductPages.module.css";
import styles from "./healthcare.module.css";

export const metadata = pageMetadata("Dental Referral Management Software for Practices", "Track patient referrals from referring offices. Use digital dental referral cards, see who sent each patient request, and give every patient a warm, timely follow-up for dental, orthodontic and specialty practices.", "/industries/healthcare", { absoluteTitle: true });

const steps = [
  { title: "Share a card", detail: "Give the offices that refer to you NFC cards with your practice’s name." },
  { title: "Make an introduction", detail: "A patient taps the card to open your branded form and request a call." },
  { title: "Follow up with care", detail: "Your team sees which office referred the patient and can assign the next call." },
];

export default function Page() {
  return <main className={`${product.page} ${styles.page}`} id="main-content">
    <header className={styles.hero}>
      <div className={styles.heroCopy}>
        <h1 className="public-eyebrow">DENTAL REFERRAL MANAGEMENT SOFTWARE</h1>
        <h2>Healthcare referral software for patient follow-up</h2>
        <p>BridgeWay Refer helps dental, orthodontic and specialty practices track patient introductions from referring offices. See which office sent each request, and give your patient coordinator a clear next step.</p>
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

    <article className="bw-doc public-content">
      <h2>Digital referral cards for partner offices</h2>
      <p>Give each referring office its own NFC referral card. Patients open your branded referral form in their browser, and their request comes straight to you with the referring office already attached.</p>
      <h2>Replace paper referral pads and referral forms</h2>
      <p>Paper referral pads and PDF dental referral forms get lost between offices. Orthodontic and specialty practices use one simple card instead. The patient taps it, and their details come straight to you with the referring dentist attached.</p>
      <h2>Patient referral tracking from request to follow-up</h2>
      <p>Review new requests in your dashboard, assign the first call, and update the status after each contact. BridgeWay Refer delivers the referral to you. From there, your office handles the patient&apos;s care the way it always does.</p>
      <section className="public-specialties">
        <p className="eyebrow">Made for every specialty</p>
        <h2>One card. Every kind of care.</h2>
        <div className="public-tile-grid">
          <article><h3>Orthodontics</h3><p>Know which dentists send you new smiles, and welcome every family the same day.</p></article>
          <article><h3>Oral surgery</h3><p>Referred patients reach your team before they shop around.</p></article>
          <article><h3>Endodontics &amp; periodontics</h3><p>Keep referring dentists close, with every referral in one place.</p></article>
          <article><h3>Pediatric dentistry</h3><p>Turn happy parents and local pediatricians into a steady source of new patients.</p></article>
        </div>
      </section>
      <h2>Built for the front desk. Loved by the doctor.</h2>
      <ul>
        <li>No app and no login for patients or referring offices. One tap opens your form.</li>
        <li>Your logo on every card, made from the material you choose.</li>
        <li>One dashboard that shows every referral, every partner office and every next step.</li>
        <li>Patient details stay behind a secure sign-in, never in email.</li>
        <li>One simple monthly price, with no setup fees or long contracts.</li>
      </ul>
    </article>
    <PublicFaq items={publicFaqs["/industries/healthcare"]} />
    <PublicClosing title="Every referral deserves a warm welcome." secondary="See how it works" />
  </main>;
}
