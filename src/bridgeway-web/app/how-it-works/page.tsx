import ProductJourney from "../../components/ProductJourney";
import Image from "next/image";
import ReferralMotion from "../../components/ReferralMotion";
export const metadata = { title: "From tap to follow-up", alternates: { canonical: "/how-it-works" } };
export default function Page() { return <main id="main-content" className="editorial referral-landing"><section className="cover"><div className="cover-copy"><h1>From tap to follow-up</h1><p>Give each partner their own NFC referral card. A customer opens your form and shares their contact details. Your team sees the referral source, assigns an owner and records the outcome.</p><a className="editorial-button" href="#walkthrough">Request a walkthrough</a></div><Image src="/photos/office.jpg" width={1440} height={960} sizes="(max-width: 720px) 100vw, 55vw" alt="" /></section><ReferralMotion audience="general" /><ProductJourney audience="general" /></main>; }
