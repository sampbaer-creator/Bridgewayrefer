"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp, Mail, MessageCircle, Sparkles } from "lucide-react";
import { useReducedMotionPreference } from "../lib/reduced-motion";
import DemoRequestForm from "./DemoRequestForm";
import experienceStyles from "./HomepageExperience.module.css";
import { trackEvent, trackWalkthrough } from "../lib/analytics";
import { publicPaths } from "../lib/site";

export default function Walkthrough() {
  const path = usePathname();
  const reducedMotion = useReducedMotionPreference();
  useEffect(() => {
    if (path === "/" && window.location.hash === "#faq") window.location.replace("#faqs");
    try {
      if (!sessionStorage.getItem("bridgeway.landing")) {
        const params = new URLSearchParams(location.search), parts = [`landing=${location.pathname}`];
        for (const key of ["utm_source", "utm_medium", "utm_campaign"]) { const value = params.get(key); if (value) parts.push(`first_${key}=${value}`); }
        sessionStorage.setItem("bridgeway.landing", parts.join("; "));
      }
    } catch { /* storage unavailable */ }
    function onClick(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const placement = (el: Element) => el.closest("header") ? "header" : el.closest("footer") ? "footer" : "page";
      const link = event.target.closest('a[href="#walkthrough"], a[href="/contact#walkthrough"]');
      if (link) trackWalkthrough("walkthrough_click", placement(link));
      const signup = event.target.closest('a[href^="/signup"]');
      if (signup) trackEvent("signup_click", { placement: placement(signup), href: signup.getAttribute("href") ?? "/signup" });
      const pricing = event.target.closest('a[href="/pricing"]');
      if (pricing) trackEvent("pricing_click", { placement: placement(pricing) });
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [path]);
  if (!publicPaths.includes(path)) return null;
  const homepage = path === "/";
  return <>
    <section className="walkthrough home-walkthrough" id="walkthrough" tabIndex={-1}>
      <div className="home-walkthrough-copy">
        {homepage && <p className="home-walkthrough-kicker">LET&apos;S BUILD A BETTER BRIDGE</p>}
        <h2>{homepage ? <>Good work<br /><em>starts together.</em></> : "Request a walkthrough"}</h2>
        <p>Tell us about your team and how referrals reach you today. We&apos;ll email you to schedule a walkthrough of the card, form and dashboard.</p>
        {homepage && <div className="walkthrough-aside">
          <span><Sparkles size={16} aria-hidden="true" /> Personal to your team</span>
          <span><MessageCircle size={16} aria-hidden="true" /> A real conversation</span>
        </div>}
      </div>
      <DemoRequestForm key={path} />
    </section>
    {homepage && (
      <div className={`${experienceStyles.iconToolbar} ${experienceStyles.liveToolbar}`} aria-label="Quick actions">
        <a href="mailto:support@bridgewayrefer.com" aria-label="Email BridgeWay Refer" title="Email BridgeWay Refer">
          <Mail size={17} aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" })}
          aria-label="Back to top"
          title="Back to top"
        >
          <ArrowUp size={17} aria-hidden="true" />
        </button>
      </div>
    )}
  </>;
}
