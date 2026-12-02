import ProductJourney from "../../../components/ProductJourney";
import Image from "next/image";
import ReferralMotion from "../../../components/ReferralMotion";
export const metadata = { title: "A simpler office-to-office handoff", alternates: { canonical: "/industries/healthcare" } };
export default function Page() { return <main id="main-content" className="editorial referral-landing"><section className="cover"><div className="cover-copy"><h1>A simpler office-to-office handoff</h1><p>A referring office shares your card. The patient enters their details, and your team sees who sent them and who needs a call.</p><a className="editorial-button" href="#walkthrough">Request a walkthrough</a></div><Image src="/photos/healthcare.jpg" width={1440} height={960} sizes="(max-width: 720px) 100vw, 55vw" alt="" /></section><ReferralMotion audience="healthcare" /><ProductJourney audience="healthcare" /></main>; }
