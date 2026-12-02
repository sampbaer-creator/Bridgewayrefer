import { marketingMetadata } from "../../lib/site";
export const metadata = marketingMetadata("/contact", "Contact", "Get help with your BridgeWay workspace or request a walkthrough for your practice or business.");
export default function ContactPage() {
  return <main id="main-content" className="bw-page">
    <h1>Contact BridgeWay</h1>
    <section className="card"><p className="eyebrow">For your team</p><h2>Help with your workspace</h2>
    <p>Email <a href="mailto:support@bridgewayrefer.com">support@bridgewayrefer.com</a> with your business name and a description of the issue. Please keep patient information out of email.</p>
    <p>Include the page you were using and what you expected to happen. Never send passwords or patient information.</p></section>
    <section className="card"><p className="eyebrow">For your business</p><h2>See BridgeWay in action</h2>
    <p><a href="#walkthrough">Request a walkthrough</a> to see how referral cards and the shared inbox work for your team.</p></section>
  </main>;
}
