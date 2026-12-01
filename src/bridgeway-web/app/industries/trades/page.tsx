import ProductJourney from "../../../components/ProductJourney";
import Image from "next/image";
import ReferralMotion from "../../../components/ReferralMotion";
export const metadata = { title: "Keep the next job in sight", alternates: { canonical: "/industries/trades" } };
export default function Page() { return <main id="main-content" className="editorial referral-landing"><section className="cover"><div className="cover-copy"><h1>Keep the next job in sight</h1><p>A contractor recommends your plumbing team. The homeowner scans your card, leaves their details, and your office assigns the call.</p><a className="editorial-button" href="#walkthrough">Request a walkthrough</a></div><Image src="/photos/trades.jpg" width={1440} height={960} sizes="(max-width: 720px) 100vw, 55vw" alt="" /></section><ReferralMotion audience="trades" /><ProductJourney audience="trades" /></main>; }
