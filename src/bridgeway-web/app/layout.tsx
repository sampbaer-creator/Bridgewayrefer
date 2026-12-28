import Walkthrough from "../components/Walkthrough";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { siteDescription, siteOrigin } from "../lib/site";
import { organizationJsonLd } from "../lib/seo";
import JsonLd from "../components/JsonLd";
import type { CSSProperties, ReactNode } from "react";
import { motionCssVariables } from "../lib/motion";
import Header from "../components/Header";
import Analytics from "../components/Analytics";
import SiteMotion from "../components/SiteMotion";
import "@fontsource-variable/dm-sans";
import "./tokens.css";
import "./globals.css";
import "./liquid-materials.css";
import "./redesign.css";
import "./walkthrough.css";
import "./auth-slab.css";
import "./public-content.css";
import "./maven.css";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#FDFDFE" };

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: { default: "Referral tracking and NFC cards | BridgeWay Refer", template: "%s | BridgeWay Refer" },
  description: siteDescription,
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
  openGraph: { type: "website", siteName: "BridgeWay Refer", title: "Referral tracking and NFC cards | BridgeWay Refer", description: siteDescription, images: [{ url: "/share.png", width: 1200, height: 630, alt: "BridgeWay Refer referral tracking with NFC referral cards" }] },
  twitter: { card: "summary_large_image", title: "Referral tracking and NFC cards | BridgeWay Refer", description: siteDescription, images: ["/share.png"] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body style={motionCssVariables as CSSProperties}>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <JsonLd data={organizationJsonLd} />
        <Header />
        <Analytics />
        <SiteMotion />
        {children}
        <footer className="site-footer">
          <Walkthrough />
          <div className="footer-inner">
            <Link className="footer-brand" href="/" aria-label="BridgeWay Refer home">
              <img className="footer-brand-logo" src="/brand-logo.png" alt="BridgeWay Refer" width={105} height={36} />
            </Link>
            <p className="footer-tag">Bridge the Referral Gap.</p>
            <nav aria-label="Footer">
              <a href="/pricing">Pricing</a>
              <a href="/industries/healthcare">Healthcare</a>
              <a href="/referral-tracking-software">Referral tracking software</a>
              <a href="/contact">Contact</a>
              <a href="/security">Security</a>
              <a href="/privacy">Privacy</a>
              <a href="/terms">Terms</a>
              <button type="button" className="footer-cookie-settings" data-cookie-settings>Cookie settings</button>
            </nav>
            <p className="footer-fine">© {new Date().getFullYear()} BridgeWay Refer · Built for healthcare and home service teams.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
