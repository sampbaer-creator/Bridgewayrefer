import Link from "next/link";
import Image from "next/image";
import ReferralMotion from "../components/ReferralMotion";
import handoffPhoto from "../public/photos/referral-handoff.jpg";

export const metadata = { title: "BridgeWay | Referrals, followed through", alternates: { canonical: "/" } };

export default function HomePage() {
  return <main className="editorial" id="main-content">
    <section className="cover referral-cover">
      <div className="cover-copy">
        <h1>Referrals, followed through.</h1>
        <p>Turn a tap or QR scan into a referral your team can assign, track, and follow up on.</p>
        <a className="editorial-button" href="#walkthrough">Request a walkthrough</a>
      </div>
      <div className="referral-cover-media">
        <Image src={handoffPhoto} alt="" fill preload sizes="100vw" />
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
