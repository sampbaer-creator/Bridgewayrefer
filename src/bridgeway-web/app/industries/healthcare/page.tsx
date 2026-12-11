import PublicClosing from "../../../components/PublicClosing";
import PublicFaq from "../../../components/PublicFaq";
import { publicFaqs } from "../../../lib/public-faqs";
import Link from "next/link";
import { pageMetadata } from "../../../lib/seo";
import BridgePhoto from "../../../components/BridgePhoto";
import NfcCard from "../../../components/NfcCard";
import HeroCables from "../../../components/HeroCables";
import RotatingPhotos from "../../../components/RotatingPhotos";
import product from "../../../components/ProductPages.module.css";
import styles from "./healthcare.module.css";

export const metadata = pageMetadata("Dental Referral Management Software for Practices", "Track patient referrals from referring offices. Use digital dental referral cards, see who sent each patient request, and give every patient a warm, timely follow-up for dental, orthodontic and specialty practices.", "/industries/healthcare", { absoluteTitle: true });

export default function Page() {
  return <main className={`${product.page} ${styles.page}`} id="main-content">
    <header className={`${styles.hero} mm-hero`}>
      <div className="mm-hero-frame">
        <div className="mm-hero-copy">
          <h1 className="public-eyebrow">DENTAL REFERRAL MANAGEMENT SOFTWARE</h1>
          <h2>Healthcare referral software for <em>patient follow-up</em></h2>
          <p>BridgeWay Refer helps dental, orthodontic and specialty practices track patient introductions from referring offices. See which office sent each request, and give your patient coordinator a clear next step.</p>
        </div>

        <div className={styles.heroVisual}>
          <div className="mm-hero-photo">
            <BridgePhoto photo="bridge-healthcare" alt="A suspension bridge over calm water at sunset" />
            <RotatingPhotos photos={["bridge-health-1", "bridge-health-2", "bridge-health-3", "bridge-health-4", "bridge-health-5", "bridge-health-6"]} />
          </div>
          <div className="mm-hero-shade" />
          <HeroCables />
          <Link className={styles.cardLink} href="/how-it-works/nfc-cards#designer" aria-label="Design your NFC referral card">
            <NfcCard material="metal" name="Juniper Dental Studio" size="large" />
          </Link>
        </div>
      </div>
    </header>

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
    {/* TODO(Sam): Add the approved pilot results and practice testimonial here. */}
    <PublicFaq items={publicFaqs["/industries/healthcare"]} />
    <PublicClosing title="Every referral deserves a warm welcome." secondary="See how it works" accentWords={2} />
  </main>;
}
