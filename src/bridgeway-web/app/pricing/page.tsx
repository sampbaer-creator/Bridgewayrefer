import PublicClosing from "../../components/PublicClosing";
import PublicFaq from "../../components/PublicFaq";
import { publicFaqs } from "../../lib/public-faqs";
import { pageMetadata, publishedPlans, breadcrumbJsonLd } from "../../lib/seo";
import { planCopy } from "../../lib/plan-copy";
import JsonLd from "../../components/JsonLd";
import WalkthroughLink from "../../components/WalkthroughLink";

export const metadata = pageMetadata("Pricing for Referral Tracking and NFC Referral Cards", "BridgeWay Refer pricing: Referral Workspace is $50 per month. Managed Calling is $400 per month. Corporate plans are quoted.", "/pricing", { absoluteTitle: true });

const included = [
  "Partner-specific NFC referral cards",
  "Branded mobile referral form, no app download",
  "Shared dashboard with assignment, status and next-action dates",
  "Referring-partner and receiving-office reports",
  "New-referral email alerts without patient details in the email",
  "Microsoft or Google sign-in for the dashboard",
];

export default function PricingPage() {
  return <main className="bw-page" id="main-content">
    <JsonLd data={breadcrumbJsonLd([["Pricing", "/pricing"]])} />
    <article className="bw-doc bw-pricing">
      <h1 className="public-eyebrow">Referral Tracking Software Pricing</h1>
      <h2 className="public-headline">Simple pricing</h2>
      <p>Referral tracking software priced simply. Pay one simple monthly price. It includes one dashboard for your whole office, and you can invite as many team members as you need at no extra cost. Cancel from your workspace at any time.</p>
      <div className="bw-pricing-grid">
        {publishedPlans.map(plan => <section key={plan.id} className="bw-pricing-plan" aria-labelledby={`plan-${plan.id}`}>
          <h2 id={`plan-${plan.id}`}>{plan.name}</h2>
          <p className="bw-pricing-price"><strong>${plan.price}</strong> <span>{plan.unit}</span></p>
          <p>{plan.summary}</p>
          <WalkthroughLink className="bw-btn bw-btn-primary" showArrow={false}>Ask about {plan.name}</WalkthroughLink>
        </section>)}
        <section className="bw-pricing-plan" aria-labelledby="plan-corporate">
          <h2 id="plan-corporate">Corporate</h2>
          <p className="bw-pricing-price"><strong>Custom</strong> <span>for groups and multi-location brands</span></p>
          <p>Volume pricing, consolidated billing and help moving your referring partners onto cards.</p>
          <WalkthroughLink className="bw-btn bw-btn-secondary" showArrow={false}>Talk to us</WalkthroughLink>
        </section>
      </div>
      <h2>Every plan includes</h2>
      <ul>{included.map(item => <li key={item}>{item}</li>)}</ul>
      <h2>NFC business referral cards</h2>
      <p>{planCopy.cards}</p>
      <h2>Not sure which plan fits?</h2>
      <p>Book a 20-minute walkthrough. We&apos;ll show you a partner tapping a card, where the request lands, and how your team follows up.</p>
      <p><WalkthroughLink className="bw-btn bw-btn-primary" /></p>
      <p className="muted">{planCopy.billing}</p>
    </article>
    <PublicFaq items={publicFaqs["/pricing"]} />
    <PublicClosing title="Simple pricing. Real referrals." />
  </main>;
}
