import Walkthrough from "../components/Walkthrough";
import type { ReactNode } from "react";
import Header from "../components/Header";
import Analytics from "../components/Analytics";
import ScrollReveal from "../components/ScrollReveal";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <Header />
        <Analytics />
        <ScrollReveal />
        {children}
        <Walkthrough />
        <footer className="site-footer">
          <div className="footer-inner">
            <a className="footer-brand" href="/" aria-label="BridgeWayRefer home">
              <img className="footer-brand-logo" src="/brand-logo.png" alt="BridgeWayRefer" width={105} height={36} />
            </a>
            <p className="footer-tag">Referrals, followed through.</p>
            <nav aria-label="Footer">
              <a href="/contact">Contact</a>
              <a href="/security">Security</a>
              <a href="/privacy">Privacy</a>
              <a href="/terms">Terms</a>
              <button type="button" className="footer-cookie-settings" data-cookie-settings>Cookie settings</button>
            </nav>
          <p className="footer-fine">© {new Date().getFullYear()} BridgeWay · Built for healthcare and home service teams.</p>
          </div>
        </footer>
      </>
  );
}
