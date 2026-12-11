import PagePhoto from "../../../components/PagePhoto";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { breadcrumbJsonLd, pageMetadata } from "../../../lib/seo";
import JsonLd from "../../../components/JsonLd";
import NfcCard from "../../../components/NfcCard";
import NfcCardDesigner from "../../../components/NfcCardDesigner";
import WalkthroughLink from "../../../components/WalkthroughLink";
import { cardMaterials } from "../../../lib/card-materials";
import styles from "../../../components/ProductPages.module.css";

export const metadata = pageMetadata(
  "Personalized NFC Referral Cards in Metal and Wood",
  "Personalized NFC referral cards with your business logo, in brushed metal or natural wood. Each card is tied to a referring partner and opens your referral form with a tap.",
  "/how-it-works/nfc-cards",
);

const notes = [
  ["Tied to a partner", "Each card is assigned to one referring partner and one receiving office, so referrals arrive already credited."],
  ["No app needed", "Tapping the card opens your branded referral form in the phone's browser on NFC-enabled phones."],
  ["Ordered with your team", "We confirm materials, artwork and quantities with you before anything is made. Contact us for a quote."],
];

export default function Page() {
  return <main id="main-content" className={styles.page}><PagePhoto photo="bridge-nfc-cards" />
    <JsonLd data={breadcrumbJsonLd([["How it works", "/how-it-works"], ["NFC cards", "/how-it-works/nfc-cards"]])} />
    <header className={styles.hero}>
      <h1 className="public-eyebrow">Personalized NFC referral cards</h1>
      <h2 className={styles.headline}>Your brand.<br /><em>Your connections.</em></h2>
      <p>Personalized NFC referral cards designed around your business. Choose your material, add your logo and make every introduction an extension of your brand.</p>
      <div className={styles.actions}>
        <a className="editorial-button public-nav-cta" href="#designer"><span>Design your card</span></a>
        <WalkthroughLink className={styles.textLink}>Request a walkthrough</WalkthroughLink>
      </div>
    </header>

    <section className={styles.section} aria-labelledby="materials-title">
      <div className={styles.inner}>
        <h2 id="materials-title" className="sr-only">Card materials</h2>
        <div className={styles.materials}>
          {cardMaterials.map(material => <article key={material.id} className={styles.material} aria-labelledby={`material-${material.id}`}>
            <div className={styles.materialStage}>
              <NfcCard material={material.id} name="Juniper Dental Studio" size="medium" />
            </div>
            <div>
              <h3 id={`material-${material.id}`}>{material.label}</h3>
              <p>{material.summary}</p>
            </div>
            <ul className={styles.checks}>{material.details.map(detail => <li key={detail}><Check size={15} aria-hidden="true" />{detail}</li>)}</ul>
          </article>)}
        </div>
      </div>
    </section>

    <section className={`${styles.section} ${styles.tinted}`} id="designer" aria-labelledby="designer-title">
      <div className={styles.inner}>
        <div className={styles.sectionHead}>
          <div>
            <p className={styles.kicker}>Card designer</p>
            <h2 id="designer-title">Put your logo<br /><em>on the card.</em></h2>
          </div>
          <p className={styles.lead}>Add your business name and logo, pick a material and turn the card over. Your design carries into the sample dashboard in this browser.</p>
        </div>
        <NfcCardDesigner />
      </div>
    </section>

    <section className={styles.section} aria-labelledby="notes-title">
      <div className={styles.inner}>
        <div className={styles.sectionHead}>
          <div>
            <p className={styles.kicker}>Good to know</p>
            <h2 id="notes-title">One card per partner.<br /><em>Every tap counted.</em></h2>
          </div>
          <Link className={styles.textLink} href="/how-it-works/dashboard">See where taps show up <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
        <ul className={styles.notes}>{notes.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
      </div>
    </section>

    <section className={`${styles.cta}`} aria-labelledby="cta-title">
      <h2 id="cta-title">Ready for cards with <em>your</em> logo?</h2>
      <p>Tell us about your referral partners and we&apos;ll walk you through materials, artwork and setup.</p>
      <div className={styles.actions}>
        <WalkthroughLink className="editorial-button public-nav-cta" showArrow={false}>Request a walkthrough</WalkthroughLink>
        <Link className={styles.textLink} href="/how-it-works#tour">See how it all connects <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </section>
  </main>;
}
