import PublicClosing from "../../components/PublicClosing";
import PublicFaq from "../../components/PublicFaq";
import { publicFaqs } from "../../lib/public-faqs";
import Link from "next/link";
import { pageMetadata } from "../../lib/seo";
import BridgeHero from "../../components/BridgeHero";
import WalkthroughVideo from "../../components/WalkthroughVideo";
import { walkthroughVideo } from "../../lib/walkthrough-video";
import styles from "../../components/ProductPages.module.css";
export const metadata = pageMetadata("How NFC Referral Cards & Tracking Work | BridgeWay Refer", "See how a partner-specific NFC referral card opens your form, records the source, and sends a request to the team responsible for follow-up.", "/how-it-works", { absoluteTitle: true });
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        keyword="HOW REFERRAL TRACKING WORKS"
        title="From tap to follow-up"
        description="Give each referral partner an NFC referral card for business. Customers open your form in their browser. Your team sees who sent the referral, assigns it to the right team member, and can reach out with a warm welcome."
        photo="bridge-how-it-works"
        rotate={["bridge-how-1", "bridge-how-2", "bridge-how-3", "bridge-how-4", "bridge-how-5", "bridge-how-6"]}
      />
      <div className={styles.page}>
        <section className={styles.section} id={walkthroughVideo.anchor} aria-labelledby="watch-title">
          <div className={styles.inner}>
            <div className={styles.sectionHead}>
              <div>
                <p className={styles.kicker}>Watch it work</p>
                <h2 id="watch-title">See it in <em>90 seconds.</em></h2>
              </div>
              <p className={styles.lead}>Follow one referral from the tap of a card to a booked visit. Everything shown is sample data.</p>
            </div>
            <WalkthroughVideo className={styles.video} />
            <details className={styles.transcript}>
              <summary>Read the transcript</summary>
              {walkthroughVideo.transcript.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            </details>
          </div>
        </section>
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
                <p>See the dashboard your team signs in to, then try it with sample data.</p>
              </Link>
              <Link className={styles.pairCard} href="/how-it-works/nfc-cards">
                <p className={styles.kicker}>Made for your business</p>
                <h3>Design your referral card</h3>
                <p>Choose your material and add your logo.</p>
              </Link>
            </div>
          </div>
        </section>
      </div>
      <section className="bw-doc public-content" id="tour">
        <h2>Four steps from introduction <em>to welcome.</em></h2>
        <ol className="public-tile-grid public-steps">
          <li><h3>Design your card.</h3><p>Choose your material and add your logo. Each partner gets their own card.</p></li>
          <li><h3>Hand it to a partner.</h3><p>Referring offices and happy customers keep the cards close.</p></li>
          <li><h3>One tap shares the details.</h3><p>The person taps the card and fills out a short form in their browser.</p></li>
          <li><h3>Your team takes it from there.</h3><p>The referral appears in your dashboard with the partner attached, ready to assign and follow up.</p></li>
        </ol>
        <h2>Find your <em>fit.</em></h2>
        <div className="public-tile-grid public-audiences">
          <Link href="/industries/healthcare">Dental &amp; specialty practices</Link>
          <Link href="/industries/trades">Home service teams</Link>
          <Link href="/pricing">Multi-location groups</Link>
          {/* Decorative: the photo beside the list changes with the hovered link. */}
          <div className="mm-swap" aria-hidden="true">
            <img src="/photos/healthcare.webp" alt="A bright, modern dental treatment room" title="A bright, modern dental treatment room" width={1200} height={802} loading="lazy" />
            <img src="/photos/trades.webp" alt="A contractor marking up building plans" title="A contractor marking up building plans" width={1200} height={675} loading="lazy" />
            <img src="/photos/office.webp" alt="A glass-walled office corridor" title="A glass-walled office corridor" width={1200} height={801} loading="lazy" />
          </div>
        </div>
      </section>
      <PublicFaq items={publicFaqs["/how-it-works"]} />
      <PublicClosing title="Ready to build your bridge?" secondary="Request a walkthrough" accentWords={2} />
    </main>
  );
}
