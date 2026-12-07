import { pageMetadata, articleJsonLd } from "../../../lib/seo";
import JsonLd from "../../../components/JsonLd";
import EditorialPhoto from "../../../components/EditorialPhoto";

export const metadata = pageMetadata("How to Set Up NFC Referral Cards", "Learn how to set up an NFC referral card, test the referral link, and check attribution before handing it to a partner.", "/blog/nfc-referral-cards", { type: "article" });

export default function Page() {
  return <main className="bw-page" id="main-content"><article className="bw-doc">
    <JsonLd data={articleJsonLd("How to Set Up NFC Referral Cards", "Learn how to set up an NFC referral card, test the referral link, and check attribution before handing it to a partner.", "/blog/nfc-referral-cards", "2026-11-01")} />
    <h1>NFC Referral Cards Explained</h1>
    <a href="/blog">← All field notes</a>
    <p>An NFC referral card opens your contact form when someone taps it with a compatible phone. Use this checklist to test the card before a referring office or local partner hands it out.</p>
    <EditorialPhoto src="/photos/referral-handoff.jpg" />
    <h2>Use a partner-specific link</h2>
    <p>Assign the link to the partner and destination before writing the card. Each form submission can then carry the referral source.</p>
    <h2>Test the tap and referral link</h2>
    <p>Try the card on a compatible phone, then open the same link directly. Make sure both open the right form. Submit a test request and check the inbox for the correct partner and receiving location.</p>
    <h2>Tell partners when to hand it out</h2>
    <p>Give partners a simple line to use at the handoff. Explain that the receiving team will follow up after the person submits the form.</p>
    <aside className="card"><h2>Before the first handoff</h2><ul><li>Confirm the referring partner and receiving office.</li><li>Test the NFC tap and referral link.</li><li>Preview the form and check the business name.</li><li>Agree who will follow up on incoming requests.</li></ul></aside>
    <p><a href="/how-it-works">See how the referral reaches your team</a>.</p>
  </article></main>;
}
