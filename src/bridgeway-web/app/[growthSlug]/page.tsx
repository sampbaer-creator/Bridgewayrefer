import Link from "next/link";
import { notFound } from "next/navigation";
import { growthPages } from "../../lib/growth-pages";
import { planCopy } from "../../lib/plan-copy";
import { marketingMetadata } from "../../lib/site";

const existingLabels: Record<string, string> = {
  "/blog/nfc-referral-cards": "How NFC referral cards work",
  "/industries/healthcare": "Referral tracking for healthcare",
  "/industries/trades": "Referral tracking for trades",
  "/tools/referral-rate": "Referral rate calculator",
  "/tools/referral-roi": "Referral ROI calculator",
  "/tools/referral-tracker": "Download the referral tracking spreadsheet",
  "/security": "Referral tracking security",
  "/privacy": "Privacy notice",
  "/contact": "Contact BridgeWay",
};

type Properties = { params: Promise<{ growthSlug: string }> };

function findPage(slug: string) {
  if (!Object.hasOwn(growthPages, slug)) notFound();
  return growthPages[slug];
}

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(growthPages).map(growthSlug => ({ growthSlug }));
}

export async function generateMetadata({ params }: Properties) {
  const { growthSlug } = await params;
  const page = findPage(growthSlug);
  return marketingMetadata("/" + growthSlug, page.seoTitle ?? page.title, page.description);
}

export default async function GrowthPage({ params }: Properties) {
  const page = findPage((await params).growthSlug);
  return <main className="bw-page" id="main-content">
    <article className="bw-doc">
      <h1>{page.title}</h1>
      <p>{page.description}</p>
      <p><a className="bw-btn bw-btn-primary" href="#walkthrough">Request a walkthrough</a></p>
      {page.sections.map(section => <section key={section.title}>
        <h2>{section.title}</h2>
        <p>{section.copy}</p>
      </section>)}
      {page.example && <aside className="card" aria-label="Sample callback form">
        <h2>Sample callback form</h2>
        <p>{page.example.recipient} receives the request. {page.example.partner} is attached as the referring office.</p>
        <ul>{page.example.fields.map(field => <li key={field}>{field}</li>)}</ul>
      </aside>}
      {page.sources && <section>
        <p>BridgeWay Referral Workspace starts at ${planCopy.workspace.fromUsd} per month.</p>
        <h2>Vendor references</h2>
        <ul>{page.sources.map(source => <li key={source.href}><a href={source.href}>{source.label}</a></li>)}</ul>
      </section>}
      <nav aria-label="Related pages">
        <h2>Related pages</h2>
        <ul>{page.related.map(path => <li key={path}><Link href={path}>{growthPages[path.slice(1)]?.title ?? existingLabels[path]}</Link></li>)}</ul>
      </nav>
    </article>
  </main>;
}
