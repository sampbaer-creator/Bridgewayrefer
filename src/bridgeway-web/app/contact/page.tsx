import PagePhoto from "../../components/PagePhoto";
import { pageMetadata } from "../../lib/seo";
import { Mail, Radio } from "lucide-react";

export const metadata = pageMetadata("Contact BridgeWay Refer for Support or a Walkthrough", "Get help with your BridgeWay Refer workspace or request a walkthrough of NFC referral cards and the shared follow-up dashboard.", "/contact");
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
  </main>;
}
