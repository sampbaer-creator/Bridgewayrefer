import Link from "next/link";
import Image from "next/image";
import ReferralMotion from "../components/ReferralMotion";
import coverPhoto from "../public/photos/referral-handoff.jpg";
import styles from "./home-story.module.css";

export const metadata = { title: "BridgeWay | Referrals, followed through", alternates: { canonical: "/" } };

export default function HomePage() {
  return <main className={`editorial ${styles.home}`} id="main-content">
    <section className={`cover home-cover ${styles.cover}`}>
      <div className="cover-copy">
        <h1>Referrals, followed through.</h1>
        <p>Customers tap or scan your card. Your team gets the referral and knows who should follow up.</p>
        <div className={styles.actions}>
          <a className="editorial-button" href="#walkthrough">Request a walkthrough</a>
          <a className={styles.chapterLink} href="#referral-handoff">See the handoff <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <Image src={coverPhoto} alt="Two people exchanging a card by an office window" preload sizes="(max-width: 720px) 100vw, 62vw" />
    </section>
    <ReferralMotion id="referral-handoff" />
    <section className={`industry-section ${styles.industries}`}>
      <h2>Who we work with</h2>
      <div className="industry-grid">{[
        ["healthcare", "Healthcare", "From the referring office to the team scheduling the visit."],
        ["trades", "Trades", "From a contractor’s introduction to the next service call."],
      ].map(([slug, title, copy]) => <Link key={slug} href={`/industries/${slug}`}>
        <Image src={`/photos/${slug}.jpg`} width={720} height={450} alt="" sizes="(max-width: 720px) 100vw, 45vw" />
        <div className={styles.industryCopy}>
          <h3>{title} <span aria-hidden="true">↗</span></h3><p>{copy}</p>
        </div>
      </Link>)}</div>
    </section>
  </main>;
}
