import { Radio, Inbox, CheckCheck } from "lucide-react";

export default function ProductJourney({ audience = "general" }: { audience?: "general" | "healthcare" | "trades" }) {
  const healthcare = audience === "healthcare";
  const trades = audience === "trades";
  return <section className="product-journey" aria-label="Your referral workflow">
    <p className="eyebrow">A clear next step</p>
    <h2>{healthcare ? "From the referring office to your front desk." : trades ? "From a partner’s recommendation to your next call." : "One introduction. A shared place to follow through."}</h2>
    <div className="journey-grid">
      {[
        { Icon: Radio, title: "Connect your partners", text: "Give each partner an NFC referral card connected to the receiving office. The source travels with the request." },
        { Icon: Inbox, title: healthcare ? "Give your team the handoff" : "Bring requests into one inbox", text: healthcare ? "A patient shares their contact details. Your staff sees who referred them and assigns the follow-up." : "See the customer, referring partner, and receiving office together. Assign a person responsible for the next call." },
        { Icon: CheckCheck, title: "Keep the next step visible", text: "Update the status, record the next action, and review which partners send requests that reach an outcome." },
      ].map(({ Icon, title, text }, index) => <article key={title}><Icon size={26} aria-hidden="true" /><span className="journey-number">0{index + 1}</span><h3>{title}</h3><p>{text}</p></article>)}
    </div>
    <a className="editorial-button" href="#walkthrough">See the workspace with us →</a>
  </section>;
}
