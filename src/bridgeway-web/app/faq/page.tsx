import { marketingMetadata } from "../../lib/site";
export const metadata = marketingMetadata("/faq", "NFC referral and workspace FAQ", "Get answers about tapping a referral card, sharing contact details, assigning callbacks, and setting up a BridgeWay workspace.");
const questions = [
["Does the customer need an app?", "No. Tapping the NFC card opens the form in a compatible phone’s browser."],
["Who receives the referral?", "The receiving business sees it in its inbox and can assign someone to follow up."],
["Can we see which partner sent it?", "Yes. A partner-specific card or link identifies the source."],
["How do we get started?", "Request a walkthrough. We’ll discuss your offices and partners and help prepare your workspace."],
["Can several people use the inbox?", "Authorized members can review requests, assign an owner, and update follow-up status."],
["What if a phone cannot read NFC?", "Check whether NFC is enabled and try holding the card against the phone’s NFC reader. If the phone cannot read NFC, ask the receiving office how to contact them."],
["Where do staff sign in?", "Choose Microsoft or Google using the email invited to your workspace."],
["Where do we manage billing?", "Workspace administrators can review billing and available subscription management options in the workspace."]
];
export default function Page() { return <main className="editorial-article faq-page" id="main-content"><p className="eyebrow">Good to know</p><h1>Frequently asked questions</h1><p>From the first tap to your team’s next call.</p>{questions.map(([q,a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}<p>Still have a question? <a href="/contact">Talk to BridgeWay →</a></p></main>; }
