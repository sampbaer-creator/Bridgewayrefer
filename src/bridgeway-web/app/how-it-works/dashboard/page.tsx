import PagePhoto from "../../../components/PagePhoto";
import { ArrowRight, BarChart3, Bell, Building2, CalendarRange, CheckCheck, Clock3, Inbox, Radio } from "lucide-react";
import Link from "next/link";
import { breadcrumbJsonLd, pageMetadata } from "../../../lib/seo";
import JsonLd from "../../../components/JsonLd";
import DemoLink from "../../../components/DemoLink";
import WalkthroughLink from "../../../components/WalkthroughLink";
import styles from "../../../components/ProductPages.module.css";

export const metadata = pageMetadata(
  "Referral Tracking Dashboard & Demo",
  "Try the referral management dashboard with sample data: submissions, card opens, completed referrals, partner analytics and follow-up queues.",
  "/how-it-works/dashboard",
);

const features = [
  { icon: Inbox, title: "Referral submissions", text: "Every referral your partners send, counted by the month it arrived." },
  { icon: Radio, title: "Referral card opens", text: "Visits from NFC card taps, by partner." },
  { icon: CheckCheck, title: "Completed referrals", text: "Referrals your team finished, counted in the month they were completed." },
  { icon: Clock3, title: "Follow-up queue", text: "New, unassigned and overdue referrals that still need a call." },
  { icon: CalendarRange, title: "Monthly, yearly and all time", text: "Switch reporting periods and compare against the previous month." },
  { icon: BarChart3, title: "Referring partner analytics", text: "See which partners send referrals and which of those referrals are completed." },
  { icon: Building2, title: "Receiving office reports", text: "Referrals and completions for each location that receives them." },
  { icon: Bell, title: "New-referral alerts", text: "Email alerts for new referrals, without patient details in the email." },
];

export default function Page() {
  return <main id="main-content" className={styles.page}><PagePhoto photo="bridge-dashboard-forest" />
    <JsonLd data={breadcrumbJsonLd([["How it works", "/how-it-works"], ["Dashboard", "/how-it-works/dashboard"]])} />
    <header className={styles.hero}>
      <h1 className="public-eyebrow">Referral tracking dashboard</h1>
      <h2 className={styles.headline}>See where every<br /><em>referral leads.</em></h2>
      <p>Track your referrals, understand your strongest referral partners, and manage follow-ups from one connected workspace.</p>
      <div className={styles.actions}>
        <DemoLink className="editorial-button public-nav-cta" placement="hero"><span>Try demo</span></DemoLink>
        <WalkthroughLink className={styles.textLink}>Get started</WalkthroughLink>
      </div>
    </header>

    <section className={styles.section} id="demo" aria-labelledby="demo-title">
      <div className={styles.inner}>
        <div className={styles.sectionHead}>
          <div>
            <p className={styles.kicker}>The dashboard</p>
            <h2 id="demo-title">The workspace your<br /><em>team signs in to.</em></h2>
          </div>
          <p className={styles.lead}>This is the BridgeWay Refer referral tracking software your team uses, filled with sample data. Open the demo to move referrals, log calls and check your numbers the way your team would. No sign-in needed.</p>
        </div>
        <figure className={styles.browser}>
          <DemoLink className={styles.shot} placement="photo">
            <picture>
              <source media="(max-width: 700px)" srcSet="/photos/dashboard-phone-2026-12b.webp" width={780} height={1500} />
              <img src="/photos/dashboard-2026-12b.webp" alt="The BridgeWay Refer dashboard with sample data: monthly submissions, link opens, completed referrals and a follow-up list. Opens the demo." width={2160} height={1350} loading="lazy" />
            </picture>
          </DemoLink>
        </figure>
        <div className={styles.shotAction}><DemoLink className="editorial-button public-nav-cta" placement="below_photo"><span>Try demo</span></DemoLink></div>
        <p className={styles.caption}>Sample business, partners and referrals. No real customer or patient information is shown.</p>
      </div>
    </section>

    <section className={`${styles.section} ${styles.tinted}`} aria-labelledby="features-title">
      <div className={styles.inner}>
        <div className={styles.sectionHead}>
          <div>
            <p className={styles.kicker}>What it tracks</p>
            <h2 id="features-title">Referral management<br /><em>without the spreadsheet.</em></h2>
          </div>
          <p className={styles.lead}>Each NFC card is tied to a referring partner, so every referral arrives already credited to the partner who sent it.</p>
        </div>
        <ul className={styles.features}>
          {features.map(({ icon: Icon, title, text }) => <li key={title}><Icon size={22} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></li>)}
        </ul>
      </div>
    </section>

    <section className={styles.section} aria-labelledby="next-title">
      <div className={`${styles.inner} ${styles.pair}`}>
        <h2 id="next-title" className="sr-only">Keep exploring</h2>
        <Link className={styles.pairCard} href="/how-it-works/nfc-cards">
          <p className={styles.kicker}>NFC referral cards</p>
          <h3>Design your referral card</h3>
          <p>Choose metal or wood and see your logo on the card your partners hand out.</p>
          <span>Design your card <ArrowRight size={14} aria-hidden="true" /></span>
        </Link>
        <Link className={styles.pairCard} href="/how-it-works#tour">
          <p className={styles.kicker}>How it works</p>
          <h3>Follow one referral end to end</h3>
          <p>See the steps from handing out a card to following up in the dashboard.</p>
          <span>See the four steps <ArrowRight size={14} aria-hidden="true" /></span>
        </Link>
      </div>
    </section>

    <section className={styles.cta} aria-labelledby="cta-title">
      <h2 id="cta-title">See it with <em>your</em> partners.</h2>
      <p>Book a 20-minute walkthrough and we&apos;ll show you how your referral network would look in BridgeWay Refer.</p>
      <div className={styles.actions}>
        <WalkthroughLink className="editorial-button public-nav-cta" showArrow={false}>Request a walkthrough</WalkthroughLink>
        <WalkthroughLink className={styles.textLink}>Get started</WalkthroughLink>
      </div>
    </section>
  </main>;
}
