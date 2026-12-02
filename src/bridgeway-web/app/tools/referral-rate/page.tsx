import ReferralCalculator from "../../../components/ReferralCalculator";

export const metadata = { title: "Referral Rate Calculator", description: "Use this referral rate calculator to see what share of recorded card-link opens led to a submitted referral.", alternates: { canonical: "/tools/referral-rate" } };

export default function Page() {
  return <main className="bw-page" id="main-content"><article className="bw-doc">
    <h1>Referral Rate Calculator</h1>
    <p>Use this referral rate calculator to see what share of recorded card-link opens led to a submitted referral.</p>
    <ReferralCalculator mode="rate" />
    <h2>Use counts from the same period</h2>
    <p>Choose one reporting period and use form opens and submissions from that same period and location. For example, if a card’s form opened 80 times in April and people submitted 20 requests, the submission rate was 25%.</p>
    <h2>Read the rate alongside the counts</h2>
    <p>Repeat opens count each time, so a form-open total can be higher than the number of people who saw the form. Compare both counts before drawing a conclusion. A small change in submissions can move the rate substantially when a partner sends only a few people.</p>
    <p><a href="#walkthrough">Request a walkthrough</a> or <a href="/">see how BridgeWay works</a>.</p>
  </article></main>;
}
