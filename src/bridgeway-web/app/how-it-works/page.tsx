import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { pageMetadata } from "../../lib/seo";
import BridgeHero from "../../components/BridgeHero";
import ProductJourney from "../../components/ProductJourney";
import ProductTour from "../../components/ProductTour";
import NfcCard from "../../components/NfcCard";
import styles from "../../components/ProductPages.module.css";
export const metadata = pageMetadata("How NFC Referral Cards and Referral Tracking Work", "See how a partner-specific NFC referral card opens your form, records the source, and sends a request to the team responsible for follow-up.", "/how-it-works");
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        title="From tap to follow-up"
        description="Give each partner an NFC referral card or a link to share. Customers open your form in their browser. Your team sees who sent the referral, assigns the next call, and records the outcome."
        photo="bridge-how-it-works"
      />
      <div className={styles.page}>
        <div className={`${styles.section} ${styles.tinted}`} id="tour">
          <ProductTour />
        </div>
        <section className={styles.section} aria-labelledby="explore-title">
          <div className={styles.inner}>
            <div className={styles.sectionHead}>
              <div>
                <p className={styles.kicker}>Explore each part</p>
                <h2 id="explore-title">Two products.<br /><em>One referral network.</em></h2>
              </div>
            </div>
            <div className={styles.pair}>
              <Link className={styles.pairCard} href="/how-it-works/dashboard">
                <p className={styles.kicker}>Referral intelligence</p>
                <h3>Explore the dashboard</h3>
                <div className={styles.materialStage} aria-hidden="true">
                  <div className={styles.miniStats}>
                    <div><small>Submissions</small><strong>16</strong></div>
                    <div><small>Completed</small><strong>9</strong></div>
                    <div data-tone="attention"><small>Needs attention</small><strong>3</strong></div>
                  </div>
                </div>
                <p>Switch reporting periods, change the chart and work the referral inbox with sample data.</p>
                <span>Explore the dashboard <ArrowRight size={14} aria-hidden="true" /></span>
              </Link>
              <Link className={styles.pairCard} href="/how-it-works/nfc-cards">
                <p className={styles.kicker}>Made for your business</p>
                <h3>Design your referral card</h3>
                <div className={styles.materialStage}><NfcCard material="metal" name="Juniper Dental Studio" size="small" /></div>
                <p>Choose metal or wood, add your logo and turn the card over.</p>
                <span>Design your card <ArrowRight size={14} aria-hidden="true" /></span>
              </Link>
            </div>
          </div>
        </section>
      </div>
      <ProductJourney audience="general" />
    </main>
  );
}
