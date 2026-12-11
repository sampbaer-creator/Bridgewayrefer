import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "next/link";
import { pageMetadata } from "../../../lib/seo";
import BridgePhoto from "../../../components/BridgePhoto";
import NfcCard from "../../../components/NfcCard";
import WalkthroughLink from "../../../components/WalkthroughLink";
import product from "../../../components/ProductPages.module.css";
import styles from "./healthcare.module.css";

export const metadata = pageMetadata("Healthcare Referral Management Software for Practices", "Track patient referrals from referring offices. Use digital referral cards, see who sent each patient request, and assign follow-up for dental, orthodontic and specialty practices.", "/industries/healthcare");

export default function Page() {
  return <main className={product.page} id="main-content">
    <header className={styles.hero}>
      <div className={styles.photograph} aria-hidden="true">
        <BridgePhoto photo="bridge-dental" />
      </div>
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <p className={product.kicker}>For dental and specialty practices</p>
          <h1>From a referral<br />to <em>a follow-up.</em></h1>
          <p>Your referring offices hand out a branded NFC card. One tap lets the patient request a call, and your team sees who sent them.</p>
          <div className={styles.actions}>
            <WalkthroughLink className={`editorial-button ${styles.primary}`} />
            <a className={styles.demoLink} href="#referral-demo">How referrals work <ArrowDown size={16} aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </header>

    <section className={styles.cardStory} id="referral-demo" aria-labelledby="card-story-title">
      <figure className={styles.cardStage}>
        <NfcCard material="metal" name="Juniper Dental Studio" size="large" />
      </figure>
      <div className={styles.storyCopy}>
        <h2 id="card-story-title">An introduction they can take with them.</h2>
        <p>A dentist hands the patient a card with your practice’s name on it. The patient can tap it whenever they’re ready to request a call.</p>
        <ol className={styles.steps}>
          <li><strong>Share a card.</strong> Give each referring office its own NFC cards.</li>
          <li><strong>Make an introduction.</strong> A tap opens your branded referral form.</li>
          <li><strong>Follow up with care.</strong> Your team sees who sent the patient and who should call.</li>
        </ol>
        <Link className={product.textLink} href="/how-it-works/nfc-cards#designer">Design your referral card <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    </section>

    <section className={styles.close} aria-labelledby="pilot-title">
      <h2 id="pilot-title">Start with five referring offices.</h2>
      <p>Give each office a card, pick who will call new patients, and see which introductions turn into a scheduled next step.</p>
      <WalkthroughLink className="editorial-button public-nav-cta" />
    </section>
  </main>;
}
