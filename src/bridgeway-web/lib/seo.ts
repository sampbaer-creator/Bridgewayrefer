import type { Metadata } from "next";
import { siteOrigin } from "./site";

const shareImage = { url: "/share.png", width: 1200, height: 630, alt: "BridgeWay referral tracking with NFC referral cards" };

/**
 * Metadata for an indexable marketing page. Each page gets its own canonical URL plus
 * Open Graph and Twitter titles, so shared links describe the page instead of the whole site.
 */
export function pageMetadata(title: string, description: string, path: string, options: { absoluteTitle?: boolean; type?: "website" | "article" } = {}): Metadata {
  const fullTitle = options.absoluteTitle ? title : `${title} | BridgeWay`;
  return {
    title: options.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { type: options.type ?? "website", siteName: "BridgeWay", url: siteOrigin + path, title: fullTitle, description, images: [shareImage] },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [shareImage.url] },
  };
}

/** Plans as published on /pricing. Keep in sync with Settings.cs billing configuration. */
export const publishedPlans = [
  { id: "workspace", name: "Referral Workspace", price: 50, unit: "per location / month", summary: "Referral inbox, partner tracking, staff access, monthly reports and NFC card management." },
  { id: "managed-calling", name: "Managed Calling", price: 400, unit: "per location / month", summary: "Everything in Referral Workspace, plus the BridgeWay team calls new referrals and logs each outcome in your workspace." },
] as const;

export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteOrigin}/#organization`,
      name: "BridgeWay",
      alternateName: "BridgeWay Refer",
      url: siteOrigin,
      logo: `${siteOrigin}/brand-logo.png`,
      email: "support@bridgewayrefer.com",
    },
    { "@type": "WebSite", "@id": `${siteOrigin}/#website`, url: siteOrigin, name: "BridgeWay", publisher: { "@id": `${siteOrigin}/#organization` } },
    {
      "@type": "SoftwareApplication",
      "@id": `${siteOrigin}/#software`,
      name: "BridgeWay Referral Workspace",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: "Referral tracking software with partner-specific NFC referral cards and a shared follow-up inbox for dental, healthcare and home-service teams.",
      publisher: { "@id": `${siteOrigin}/#organization` },
      offers: publishedPlans.map(plan => ({ "@type": "Offer", name: plan.name, price: plan.price, priceCurrency: "USD", url: `${siteOrigin}/pricing`, priceSpecification: { "@type": "UnitPriceSpecification", price: plan.price, priceCurrency: "USD", unitText: plan.unit } })),
    },
  ],
};

export function breadcrumbJsonLd(items: [name: string, path: string][]) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", "/"] as [string, string], ...items].map(([name, path], index) => ({ "@type": "ListItem", position: index + 1, name, item: siteOrigin + path })) };
}

export function articleJsonLd(title: string, description: string, path: string, datePublished: string) {
  return { "@context": "https://schema.org", "@type": "Article", headline: title, description, datePublished, dateModified: datePublished, mainEntityOfPage: siteOrigin + path, image: `${siteOrigin}/share.png`, author: { "@id": `${siteOrigin}/#organization` }, publisher: { "@id": `${siteOrigin}/#organization` } };
}
