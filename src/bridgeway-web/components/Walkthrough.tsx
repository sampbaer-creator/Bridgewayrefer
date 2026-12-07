"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp, Mail, MessageCircle, Sparkles } from "lucide-react";
import { useReducedMotionPreference } from "../lib/reduced-motion";
import DemoRequestForm from "./DemoRequestForm";
import experienceStyles from "./HomepageExperience.module.css";
import { trackWalkthrough } from "../lib/analytics";
import { publicPaths } from "../lib/site";

export default function Walkthrough() {
  const path = usePathname();
  const reducedMotion = useReducedMotionPreference();
  useEffect(() => {
    if (path === "/" && window.location.hash === "#faq") window.location.replace("/faq");
    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest('a[href="#walkthrough"]');
      if (link) trackWalkthrough("walkthrough_click", link.closest("header") ? "header" : "page");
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
        <p>Tell us about your team and how referrals reach you today. We’ll email you to set up a time to walk through the card, form, and shared inbox.</p>
        {homepage && <div className="walkthrough-aside">
          <span><Sparkles size={16} aria-hidden="true" /> Personal to your team</span>
          <span><MessageCircle size={16} aria-hidden="true" /> A real conversation</span>
        </div>}
      </div>
      <DemoRequestForm key={path} />
    </section>
    {homepage && (
      <div className={`${experienceStyles.iconToolbar} ${experienceStyles.liveToolbar}`} aria-label="Quick actions">
        <a href="mailto:support@bridgewayrefer.com" aria-label="Email BridgeWay" title="Email BridgeWay">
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
