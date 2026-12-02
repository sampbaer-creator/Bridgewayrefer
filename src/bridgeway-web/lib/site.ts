import { growthPaths } from "./growth-pages";

export const siteOrigin = "https://bridgewayrefer.com";
export const siteDescription = "BridgeWay is referral tracking software for healthcare and home service teams. Capture partner introductions with NFC cards and assign follow-up in one inbox.";
export const publicPaths = ["/", "/how-it-works", "/industries/healthcare","/industries/dental", "/industries/trades", "/contact", "/faq", "/blog", "/blog/nfc-referral-cards", "/our-story", "/privacy", "/terms", "/security", "/tools/referral-rate", "/tools/referral-roi", "/tools/referral-tracker", ...growthPaths];

export function marketingMetadata(path: string, title: string, description: string) {
  const shareTitle = title + " | BridgeWay";
  const image = { url: "/share.png", width: 1200, height: 630, alt: "BridgeWay referral tracking" };
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: shareTitle, description, url: path, siteName: "BridgeWay", images: [image] },
    twitter: { card: "summary_large_image" as const, title: shareTitle, description, images: [image.url] },
  };
}
