import { pageMetadata } from "../../lib/seo";
import { ChevronDown } from "lucide-react";

export const metadata = pageMetadata("Referral Tracking and NFC Card FAQs", "Find answers about NFC referral cards, sharing referral links, tracking partners, team access, and getting started with BridgeWay.", "/faq");
const questions = [
["Does the customer need an app?", "No. Tapping the NFC card opens the form in the phone’s browser."],
["Who receives the referral?", "The receiving business sees it in its inbox and can assign someone to follow up."],
["Can we see which partner sent it?", "Yes. Use a separate card or link for each partner. The source appears with the submitted referral in your inbox."],
["How do we get started?", "Request a walkthrough. We’ll discuss your offices and partners and help prepare your workspace."],
["Can several people use the inbox?", "Authorized members can review requests, assign an owner, and update follow-up status."],
["What if a phone cannot read NFC?", "Share the card’s referral link directly. It opens the same form in the phone’s browser."],
["How is an NFC referral card different from an NFC business card?", "A business card typically shares your contact information. A BridgeWay referral card opens a form so the person can request a follow-up and your team can see who referred them."],
["Where do staff sign in?", "Choose Microsoft or Google using the email invited to your workspace."],
["Where do we manage billing?", "Workspace administrators can review billing and available subscription management options in the workspace."]
];
export default function Page() { return <main className="editorial-article faq-page" id="main-content"><p className="eyebrow">Good to know</p><h1>Frequently asked questions</h1><p>From the first tap to your team’s next call.</p>{questions.map(([q,a]) => <details key={q}><summary>{q}<ChevronDown size={18} aria-hidden="true" /></summary><p>{a}</p></details>)}<p>See <a href="/how-it-works">how referral tracking works</a> or read the <a href="/blog/nfc-referral-cards">NFC referral card setup guide</a>.</p><p>Still have a question? <a href="/contact">Talk to BridgeWay →</a></p></main>; }
