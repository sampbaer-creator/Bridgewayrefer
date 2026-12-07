import { pageMetadata } from "../../../lib/seo";
import ReferralCalculator from "../../../components/ReferralCalculator";

export const metadata = pageMetadata("Referral ROI Calculator", "Use this referral ROI calculator to estimate potential return based on your own referral volume, conversion rate and contribution per booking.", "/tools/referral-roi");

export default function Page() {
  return <main className="bw-page" id="main-content"><article className="bw-doc">
    <h1>Referral ROI Calculator</h1>
    <p>Estimate what your referral program contributes after costs. Use your own request volume, booking rate, contribution per booking, and costs for the same period.</p>
    <ReferralCalculator mode="roi" />
    <p><a href="#walkthrough">Request a walkthrough</a> or <a href="/tools/referral-rate">calculate your referral submission rate</a>.</p>
  </article></main>;
}
