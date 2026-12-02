import { marketingMetadata } from "../../../lib/site";
export const metadata = marketingMetadata("/blog/nfc-referral-cards", "How NFC Referral Cards Work", "A physical NFC referral card opens a branded form on a compatible phone and connects the request to the referring partner.");

export default function Page() {
  return <main className="bw-page" id="main-content"><article className="bw-doc">
    <h1>How NFC Referral Cards Work</h1>
    <a href="/blog">← All field notes</a>
    <p>A physical NFC referral card opens a branded form on a compatible phone and connects the request to the referring partner.</p>
    <h2>Use a partner-specific link</h2>
    <p>Assign the link to the partner and destination before printing or writing the card. Each form submission can then carry the referral source.</p>
    <h2>Test the NFC tap</h2>
    <p>Test each programmed card with the phones your team uses. Check that the form displays the right business and that an example submission reaches the intended office.</p>
    <h2>Tell partners when to hand it out</h2>
    <p>Give partners a simple line to use at the handoff. Explain that the receiving team will follow up after the person submits the form.</p>
    <p>See how the same card handoff works for <a href="/industries/dental">dental teams</a> and <a href="/industries/trades">home service teams</a>.</p><aside className="card"><h2>Before the first handoff</h2><ul><li>Confirm the referring partner and receiving office.</li><li>Test the NFC tap on a compatible phone.</li><li>Preview the form and check the business name.</li><li>Agree who will follow up on incoming requests.</li></ul></aside>
  </article></main>;
}
