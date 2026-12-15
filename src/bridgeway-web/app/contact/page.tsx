import PagePhoto from "../../components/PagePhoto";
import { pageMetadata } from "../../lib/seo";
import { Mail, Radio } from "lucide-react";

export const metadata = pageMetadata("Contact Support or Book a Walkthrough", "Get help with your BridgeWay Refer workspace or request a walkthrough of NFC referral cards and the shared follow-up dashboard.", "/contact");
export default function ContactPage() {
  return <main id="main-content" className="bw-page bw-contact-page"><PagePhoto photo="bridge-contact" />
    <h1 className="public-eyebrow">Contact and support</h1>
      <h2 className="public-headline">Contact <em>BridgeWay Refer</em></h2>
    <div className="bw-contact-grid">
    <section className="card"><Mail aria-hidden="true" /><p className="eyebrow">For your team</p><h2>Help with your workspace</h2>
    <p>Email <a href="mailto:support@bridgewayrefer.com">support@bridgewayrefer.com</a> with your business name and a description of the issue. Please keep patient information out of email.</p>
    <p>Include the page you were using and what you expected to happen. Never send passwords or patient information.</p></section>
    <section className="card"><Radio aria-hidden="true" /><p className="eyebrow">For your business</p><h2>See your referral workflow in BridgeWay Refer</h2>
    <p><a href="#walkthrough">Request a walkthrough</a> to see how a partner shares a card, where the request lands, and how your team takes the next step.</p></section>
    </div>
    <section className="card"><h2>What to include in your message</h2>
    <p>A short, clear message helps us answer faster. Tell us your business name and the workspace you use. Say which page you were on and what you tried to do. If something looked wrong, describe what you saw.</p>
    <p>For a walkthrough, tell us what kind of business you run and how referrals reach you today. We will show you how a partner card opens your form, how the request lands in your dashboard, and how your team assigns the follow-up.</p>
    <p>We read every message. Please do not send patient names, phone numbers or notes by email. Staff can review those details inside the signed-in dashboard instead.</p>
    <p>Not sure where to start? Read <a href="/how-it-works">how BridgeWay Refer works</a> or see <a href="/pricing">pricing</a> first. Then send us your questions.</p></section>
  </main>;
}
