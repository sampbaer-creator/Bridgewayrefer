import PublicClosing from "../../components/PublicClosing";
import PublicFaq from "../../components/PublicFaq";
import { publicFaqs } from "../../lib/public-faqs";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { pageMetadata } from "../../lib/seo";
import BridgeHero from "../../components/BridgeHero";
import ProductTour from "../../components/ProductTour";
import NfcCard from "../../components/NfcCard";
import styles from "../../components/ProductPages.module.css";
export const metadata = pageMetadata("How NFC Referral Cards and Referral Tracking Work | BridgeWay Refer", "See how a partner-specific NFC referral card opens your form, records the source, and sends a request to the team responsible for follow-up.", "/how-it-works", { absoluteTitle: true });
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        keyword="HOW REFERRAL TRACKING WORKS"
        title="From tap to follow-up"
        description="Give each referral partner an NFC referral card for business. Customers open your form in their browser. Your team sees who sent the referral, assigns it to the right team member, and can reach out with a warm welcome."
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
                <p>Switch reporting periods, change the chart and work the referrals dashboard with sample data.</p>
                <span>Explore the dashboard <ArrowRight size={14} aria-hidden="true" /></span>
              </Link>
              <Link className={styles.pairCard} href="/how-it-works/nfc-cards">
                <p className={styles.kicker}>Made for your business</p>
                <h3>Design your referral card</h3>
                <div className={styles.materialStage}><NfcCard material="metal" name="Juniper Dental Studio" size="small" /></div>
                <p>Choose your material and add your logo.</p>
                <span>Design your card <ArrowRight size={14} aria-hidden="true" /></span>
              </Link>
            </div>
          </div>
        </section>
      </div>
      <section className="bw-doc public-content">
        <h2>Four steps from introduction to welcome.</h2>
        <ol className="public-tile-grid public-steps">
          <li><h3>Design your card.</h3><p>Choose your material and add your logo. Each partner gets their own card.</p></li>
          <li><h3>Hand it to a partner.</h3><p>Referring offices and happy customers keep the cards close.</p></li>
          <li><h3>One tap shares the details.</h3><p>The person taps the card and fills out a short form in their browser.</p></li>
          <li><h3>Your team takes it from there.</h3><p>The referral appears in your dashboard with the partner attached, ready to assign and follow up.</p></li>
        </ol>
        <h2>Find your fit.</h2>
        <div className="public-tile-grid public-audiences">
          <Link href="/industries/healthcare">Dental &amp; specialty practices</Link>
          <Link href="/industries/trades">Home service teams</Link>
          <Link href="/pricing">Multi-location groups</Link>
        </div>
      </section>
      <PublicFaq items={publicFaqs["/how-it-works"]} />
      <PublicClosing title="Ready to build your bridge?" secondary="Book a walkthrough" />
    </main>
  );
}
