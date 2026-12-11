import { ArrowRight, Inbox, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { pageMetadata } from "../../../lib/seo";
import ProductTour from "../../../components/ProductTour";
import NfcCard from "../../../components/NfcCard";
import WalkthroughLink from "../../../components/WalkthroughLink";
import product from "../../../components/ProductPages.module.css";
import styles from "./healthcare.module.css";

export const metadata = pageMetadata("Healthcare Referral Management Software for Practices", "Track patient referrals from referring offices. Use digital referral cards, see who sent each patient request, and assign follow-up for dental, orthodontic and specialty practices.", "/industries/healthcare");

export default function Page() {
  return <main className={product.page} id="main-content">
    <header className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={product.kicker}>For dental and specialty practices</p>
        <h1>Know who sent the patient.<br /><em>Know who’s following up.</em></h1>
        <p>Give referring offices your branded NFC cards. When a patient taps and requests a call, your team sees where the referral came from and who should follow up.</p>
        <div className={styles.actions}>
          <WalkthroughLink className="editorial-button public-nav-cta" />
          <a className={product.textLink} href="#referral-demo">See a referral in action <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
      </div>
      <figure className={styles.inbox}>
        <figcaption>Sample referral <Inbox size={18} aria-hidden="true" /></figcaption>
        <div className={styles.inboxTitle}>
          <h2>Orthodontic consultation</h2>
          <span>New request</span>
        </div>
        <dl>
          <div><dt>Referred by</dt><dd>Canyon Family Dental</dd></div>
          <div><dt>Receiving office</dt><dd>Juniper Dental Studio</dd></div>
          <div><dt>Assigned to</dt><dd>Treatment coordinator</dd></div>
        </dl>
        <div className={styles.next}><UserRoundCheck size={20} aria-hidden="true" /><div><small>Next step</small><strong>Call patient to schedule</strong></div></div>
      </figure>
    </header>

    <div className={`${product.section} ${product.tinted} ${styles.demo}`} id="referral-demo">
      <ProductTour healthcare />
    </div>

    <section className={product.section} aria-labelledby="tools-title">
      <div className={product.inner}>
        <div className={product.sectionHead}>
          <h2 id="tools-title">What each office sees</h2>
          <p className={product.lead}>The referring office hands over your card. Your team works the request from a shared inbox.</p>
        </div>
        <div className={product.pair}>
          <Link className={product.pairCard} href="/how-it-works/nfc-cards#designer">
            <h3>Design your referral card</h3>
            <div className={product.materialStage}><NfcCard material="metal" name="Juniper Dental Studio" size="medium" /></div>
            <p>Put your practice name and logo on the card and the form patients open.</p>
            <span>Try the card designer <ArrowRight size={14} aria-hidden="true" /></span>
          </Link>
          <Link className={product.pairCard} href="/how-it-works/dashboard">
            <h3>See what happens after the tap</h3>
            <div className={product.materialStage}>
              <div className={product.miniStats}>
                <div><small>Submissions</small><strong>16</strong></div>
                <div data-tone="attention"><small>Needs attention</small><strong>3</strong></div>
                <div><small>Completed</small><strong>9</strong></div>
              </div>
            </div>
            <p>Explore a sample inbox and see which partners send referrals to each location.</p>
            <span>Explore the sample dashboard <ArrowRight size={14} aria-hidden="true" /></span>
          </Link>
        </div>
      </div>
    </section>

    <section className={styles.close} aria-labelledby="pilot-title">
      <h2 id="pilot-title">Start with five referring offices.</h2>
      <p>Give each office a card, pick who will call new patients, and see which introductions turn into a scheduled next step.</p>
      <WalkthroughLink className="editorial-button public-nav-cta" />
    </section>
  </main>;
}
