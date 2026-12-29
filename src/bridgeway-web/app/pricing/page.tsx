import PagePhoto from "../../components/PagePhoto";
import type { CSSProperties } from "react";
import PublicClosing from "../../components/PublicClosing";
import PublicFaq from "../../components/PublicFaq";
import { publicFaqs } from "../../lib/public-faqs";
import { pageMetadata, publishedPlans, breadcrumbJsonLd } from "../../lib/seo";
import JsonLd from "../../components/JsonLd";

export const metadata = pageMetadata("Pricing for Referral Tracking and NFC Referral Cards", "BridgeWay Refer pricing: Referral Workspace is $50 per month. Managed Calling is $400 per month. Corporate plans are quoted.", "/pricing", { absoluteTitle: true });

const included = [
  "Partner-specific NFC referral cards",
  "Branded mobile referral form, no app download",
  "Shared dashboard with assignment, status and next-action dates",
  "Referring-partner and receiving-office reports",
  "New-referral email alerts without patient details in the email",
  "Microsoft or Google sign-in for dashboard",
];

export default function PricingPage() {
  return <main className="bw-page" id="main-content"><PagePhoto photo="bridge-pricing" rotate={["bridge-pricing-1", "bridge-pricing-2", "bridge-pricing-3", "bridge-pricing-4", "bridge-pricing-5", "bridge-pricing-6"]} />
    <JsonLd data={breadcrumbJsonLd([["Pricing", "/pricing"]])} />
    <article className="bw-doc bw-pricing">
      <h1 className="public-eyebrow">Referral Tracking Software Pricing</h1>
      <h2 className="public-headline">Simple <em>pricing</em></h2>
      <p>Referral tracking software priced simply. Pay one simple monthly price. It includes one dashboard for your whole office, and you can invite as many team members as you need at no extra cost. Cancel from your workspace at any time.</p>
      <div className="bw-pricing-grid">
        {publishedPlans.map(plan => <section key={plan.id} className="bw-pricing-plan" aria-labelledby={`plan-${plan.id}`}>
          <h2 id={`plan-${plan.id}`}>{plan.name}</h2>
          <p className="bw-pricing-price" style={{ "--mm-ring-to": 100 - Math.min(100, Number(plan.price) / 4) } as CSSProperties}><svg className="mm-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle className="mm-ring-track" cx="50" cy="50" r="47" pathLength={100} /><circle className="mm-ring-value" cx="50" cy="50" r="47" pathLength={100} /></svg><strong>${plan.price}</strong> <span>{plan.unit}</span></p>
        </section>)}
        <section className="bw-pricing-plan" aria-labelledby="plan-corporate">
          <h2 id="plan-corporate">Corporate</h2>
          <p className="bw-pricing-price" style={{ "--mm-ring-to": 0 } as CSSProperties}><svg className="mm-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle className="mm-ring-track" cx="50" cy="50" r="47" pathLength={100} /><circle className="mm-ring-value" cx="50" cy="50" r="47" pathLength={100} /></svg><strong>Custom</strong> <span>for groups and multi-location brands.</span></p>
          <p>Volume pricing, consolidated billing and help moving your referring partners onto cards.</p>
        </section>
      </div>
      <h2>Every plan includes</h2>
      <ul>{included.map(item => <li key={item}>{item}</li>)}</ul>
      {/* TODO(Sam): Add “NFC business referral cards” with confirmed card quantities and refill pricing. */}
      <h2>Not sure which plan fits?</h2>
      <p>Request a walkthrough. We&apos;ll email you a 90-second video and a demo, so you can see where a request lands and how your team follows up.</p>
    </article>
    <PublicFaq items={publicFaqs["/pricing"]} />
    <PublicClosing title="Simple pricing. Real referrals." accentWords={2} />
  </main>;
}
