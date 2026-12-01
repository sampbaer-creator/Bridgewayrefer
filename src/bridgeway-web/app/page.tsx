import Link from "next/link";
import Image from "next/image";
import ReferralMotion from "../components/ReferralMotion";
import styles from "./home.module.css";

export const metadata = { title: "BridgeWay | Referrals, followed through", alternates: { canonical: "/" } };

export default function HomePage() {
  return <main className="editorial" id="main-content">
    <section className={styles.hero}>
      <div className={styles.spread}>
        <div className={styles.intro}>
          <h1>Every referral <em>has a next step.</em></h1>
          <p>Give partners one link to send a referral. See who sent it, who owns it, and when your team follows up.</p>
          <a href="#walkthrough">Request a walkthrough <span aria-hidden="true">↗</span></a>
        </div>
        <div className={styles.workspace} aria-label="Example of a referral in the workspace">
          <div className={styles.caption}><span>Referral workspace</span><small>Example</small></div>
          <h2>Jordan Lee</h2>
          <p>Referred by Meadow Clinic</p>
          <ol className={styles.timeline}>
            <li><strong>Referral received</strong><span>Contact details submitted</span></li>
            <li><strong>Assigned to Alex</strong><span>Care coordination team</span></li>
            <li><strong>Follow-up scheduled</strong><span>Tomorrow at 9:00 AM</span></li>
          </ol>
        </div>
      </div>
    </section>
    <ReferralMotion />
    <section className="industry-section">
      <h2>Who we work with</h2>
      <div className="industry-grid">{[
        ["healthcare", "Healthcare", "From the referring office to the team scheduling the visit."],
        ["trades", "Trades", "From a contractor’s introduction to the next service call."],
      ].map(([slug, title, copy]) => <Link key={slug} href={`/industries/${slug}`}>
        <Image src={`/photos/${slug}.jpg`} width={720} height={450} alt="" sizes="(max-width: 720px) 100vw, 45vw" />
        <h3>{title}</h3><p>{copy}</p>
      </Link>)}</div>
    </section>
  </main>;
}
