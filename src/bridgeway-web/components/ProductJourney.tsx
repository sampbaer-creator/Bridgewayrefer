import { Radio, Inbox, CheckCheck } from "lucide-react";

export default function ProductJourney({ audience = "general" }: { audience?: "general" | "healthcare" | "trades" }) {
  const healthcare = audience === "healthcare";
  const trades = audience === "trades";
  return <section className="product-journey" aria-label="Your referral workflow">
    <p className="eyebrow">A clear next step</p>
    <h2>{healthcare ? "From the referring office to your front desk." : trades ? "From a partner’s recommendation to your next call." : "One introduction. A shared place to follow through."}</h2>
    <div className="journey-grid">
      {[
        { Icon: Radio, title: "Give each partner a card or link", text: "Connect the card or link to the right receiving location. BridgeWay records the partner when someone submits a request." },
        { Icon: Inbox, title: healthcare ? "Assign the first patient call" : trades ? "Assign the homeowner callback" : "Bring requests into one inbox", text: healthcare ? "When a patient requests a call, the receiving front desk sees the referring office and can assign someone to follow up." : trades ? "When a homeowner asks about a job, your dispatcher sees their contact details and the partner who recommended you. Assign someone to call them back." : "See the customer, referring partner, and receiving location in one place. Assign someone to make the next call." },
        { Icon: CheckCheck, title: "Record what happened next", text: healthcare ? "Record whether your team reached the patient and what needs to happen next. Review requests by referring office when you check in with partners." : trades ? "Record whether you reached the homeowner or booked a visit. Review which partners sent requests and which requests became jobs." : "Update the status and record the next action after each call. Review outcomes by referring partner." },
      ].map(({ Icon, title, text }, index) => <article key={title}><Icon size={26} aria-hidden="true" /><span className="journey-number">0{index + 1}</span><h3>{title}</h3><p>{text}</p></article>)}
    </div>
    <a className="editorial-button" href="#walkthrough">Request a walkthrough →</a>
  </section>;
}
