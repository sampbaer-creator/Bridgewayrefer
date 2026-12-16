"use client";

import PublicFaq from "./PublicFaq";
import { publicFaqs } from "../lib/public-faqs";
import Image from "next/image";
import BridgePhoto from "./BridgePhoto";
import NfcCard from "./NfcCard";
import WalkthroughLink from "./WalkthroughLink";
import {
  AnimatePresence,
  motion,
} from "motion/react";
import { useReducedMotionPreference } from "../lib/reduced-motion";
import { ArrowRight, Check } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import HeroCables from "./HeroCables";
import RotatingPhotos from "./RotatingPhotos";
import styles from "./HomepageExperience.module.css";

const demoOrder = ["ready", "form", "sent"] as const;
type DemoStage = typeof demoOrder[number];
/** Like Maven's hero and story tabs: each step holds for 7s while a progress line fills. */
const stepMs = 7000;

const stories = [
  {
    title: "Care that carries through.",
    category: "Healthcare",
    href: "/industries/healthcare",
    image: "/photos/healthcare.webp",
    alt: "Care team speaking with a patient in a bright room",
    detail:
      "Dental referral management made simple: a warm introduction from a referring office, delivered to the right team with enough context to make the next step feel easy.",
  },
  {
    title: "The next step, made simple.",
    category: "Local services",
    href: "/industries/trades",
    image: "/photos/trades.webp",
    alt: "Local service professional ready to help",
    detail:
      "Run a contractor referral program that turns a conversation into a dependable handoff without losing the details that matter.",
  },
];

/** Groups content for the site-wide scroll reveal (components/SiteMotion.tsx). */
function Reveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return <div className={className}>{children}</div>;
}

export default function HomepageExperience() {
  const reducedMotion = useReducedMotionPreference();
  const [demoStage, setDemoStageNow] = useState<DemoStage>("ready");
  const [autoplay, setAutoplay] = useState(true);
  const [demoInView, setDemoInView] = useState(false);
  const demoRef = useRef<HTMLDivElement>(null);
  // Any tap or click hands the demo to the visitor; the automatic tour stops.
  const setDemoStage = (stage: DemoStage) => { setAutoplay(false); setDemoStageNow(stage); };

  useEffect(() => {
    const stage = demoRef.current;
    if (!stage || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(([entry]) => setDemoInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const demoPlaying = autoplay && demoInView && !reducedMotion;
  useEffect(() => {
    if (!demoPlaying) return;
    const timer = window.setTimeout(() => {
      setDemoStageNow(stage => demoOrder[(demoOrder.indexOf(stage) + 1) % demoOrder.length]);
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [demoPlaying, demoStage]);
  const activeStep = demoOrder.indexOf(demoStage);

  return (
    <main
      id="main-content"
      className={`${styles.page} homepage-experience editorial`}
    >
      <section
        id="top"
        className={`${styles.hero} mm-hero`}
        aria-labelledby="hero-title"
      >
        <div className="mm-hero-frame">
        <div className="home-cover-image mm-hero-photo">
          <BridgePhoto
            photo="bridge-home"
            alt="A suspension bridge over calm water at sunset"
          />
          <RotatingPhotos photos={["bridge-home-clifton", "bridge-home-1", "bridge-home-2", "bridge-home-3", "bridge-home-4", "bridge-home-waterfall", "bridge-home-viaduct"]} />
        </div>
        <div className="mm-hero-shade" />
        <HeroCables />
        <div className={`${styles.heroCopy} mm-hero-copy`}>
          {/* CSS animations (not JS) so the hero is visible as soon as the HTML paints, even before scripts load. */}
          <h1 className="public-eyebrow">REFERRAL TRACKING SOFTWARE &amp; NFC REFERRAL CARDS</h1>
          <h2 id="hero-title" className={styles.heroTitle}>
            <span className={styles.heroLine}>
              <span className={styles.heroRise} style={{ animationDelay: "270ms" }}>
                Bridge the
              </span>
            </span>
            {" "}
            <span className={styles.heroLine}>
              <span className={styles.heroRise} style={{ animationDelay: "400ms" }}>
                referral <em className={styles.heroItalic}>gap</em>
              </span>
            </span>
            {" "}
          </h2>
          <p className={`${styles.heroDescription} ${styles.heroFade}`} style={{ animationDelay: "680ms" }}>
            Customers tap your NFC referral card to share their details. Your team sees which referral partner sent them and who owns the next call, with no paper referral pads to lose.
          </p>
          <div className={`${styles.heroActions} ${styles.heroFade} ${styles.heroFadeActions}`} style={{ animationDelay: "820ms" }}>
            <WalkthroughLink className="editorial-button public-nav-cta" showArrow={false}>
              Request a walkthrough
            </WalkthroughLink>
          </div>
        </div>
        </div>
      </section>

      <section className={styles.handoffSection} id="handoff-demo" aria-labelledby="handoff-title">
        <div className={styles.handoffHeading}>
          <Reveal>
            <p className={styles.kicker}>A small tap. A bigger connection.</p>
            <h2 id="handoff-title">From introduction<br /><em>to next step.</em></h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className={styles.handoffIntro}>
              Give each referral partner their own business referral card. The request goes only to the dashboard of the business receiving the referral, with the partner recorded, so your team can assign the follow-up and track every referral from tap to first call.
            </p>
          </Reveal>
        </div>
        <div className={styles.handoffDemo} ref={demoRef}>
          <div className={styles.beamStage}>
            <motion.svg
              key={`beam-${demoStage}`}
              className={styles.beamSvg}
              viewBox="0 0 760 270"
              preserveAspectRatio="none"
              role="img"
              aria-label="Animated referral handoff from a BridgeWay Refer card to a phone"
            >
              <defs>
                <linearGradient id="handoff-beam-gradient" x1="0" x2="1">
                  <stop offset="0%" stopColor="#698B98" stopOpacity=".2" />
                  <stop offset="48%" stopColor="#698B98" />
                  <stop offset="100%" stopColor="#B3B5AA" stopOpacity=".65" />
                </linearGradient>
              </defs>
              <motion.path
                d="M 115 147 C 250 21, 390 251, 574 121"
                fill="none"
                stroke="url(#handoff-beam-gradient)"
                strokeWidth="2"
                strokeDasharray="5 8"
                initial={reducedMotion ? false : { pathLength: 0, opacity: 0 }}
                whileInView={{ pathLength: 1, opacity: 1 }}
                viewport={{ once: true }}
                transition={reducedMotion ? { duration: 0 } : { duration: 1.45, ease: "easeInOut", delay: 0.2 }}
              />
            </motion.svg>
            <Reveal className={styles.nfcCardWrap}>
              <button
                type="button"
                className={styles.nfcCard}
                data-lit={demoInView}
                onClick={() => setDemoStage(demoStage === "ready" ? "form" : "ready")}
                aria-label={demoStage === "ready" ? "Tap the BridgeWay Refer referral card" : "Reset the referral card demo"}
              >
                <NfcCard material="metal" name="BridgeWay Refer" logo="/brand-mark.png" size="medium" />
              </button>
            </Reveal>
            <div className={styles.beamPoint} aria-hidden="true" />
            <Reveal className={styles.phoneWrap} delay={0.12}>
              <div className={styles.phoneFrame} data-reading={demoStage === "form"} aria-label="Interactive iPhone referral preview">
                <div className={styles.phoneIsland} aria-hidden="true" />
                <div className={styles.phoneStatus}>
                  <span>9:41</span><span>●●●  ▰</span>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  {demoStage === "ready" ? (
                    <motion.div
                      key="phone-idle"
                      className={styles.phoneScreen}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                    >
                      <div className={styles.phoneMark}><Image src="/brand-mark.png" alt="BridgeWay Refer logo" title="BridgeWay Refer" width={38} height={38} /></div>
                      <p className={styles.phoneKicker}>A more personal way to connect</p>
                      <h3>Good things<br /><em>start here.</em></h3>
                      <p className={styles.phoneText}>Tap a BridgeWay Refer card to begin a warm, thoughtful referral.</p>
                      <button type="button" className={styles.phoneButton} onClick={() => setDemoStage("form")}>
                        Tap to begin <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </motion.div>
                  ) : demoStage === "form" ? (
                    <motion.div
                      key="phone-preview"
                      className={styles.phoneScreen}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                    >
                      <p className={styles.phoneKicker}>A good place to start</p>
                      <h3>Let&apos;s make<br /><em>an intro.</em></h3>
                      <label className={styles.phoneField}>
                        Sample referral type
                        <select defaultValue="care">
                          <option value="care">Care and wellness</option>
                          <option value="community">Community support</option>
                          <option value="other">Something else</option>
                        </select>
                      </label>
                      <p className={styles.phoneText}>Preview only, nothing is sent or stored.</p>
                      <button type="button" className={styles.phoneButton} onClick={() => setDemoStage("sent")}>
                        Preview the handoff
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="phone-sent"
                      className={styles.phoneScreen}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                    >
                      <div className={styles.phoneSentIcon}><Check size={23} aria-hidden="true" /></div>
                      <h3>That was<br /><em>the first step.</em></h3>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </Reveal>
          </div>
          <div className={styles.demoCaption} data-playing={demoPlaying ? "" : undefined}>
            {[<><b>01</b> Share a card</>, <><b>02</b> Tap the card to refer</>, <><b>03</b> Follow up with care</>].map((label, index) => (
              <span key={index} data-active={index === activeStep ? "" : undefined} data-done={index < activeStep ? "" : undefined}>
                {label}
                <i key={index === activeStep ? demoStage : "idle"} className={styles.progress} aria-hidden="true" />
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.storySection} id="stories" aria-labelledby="stories-title">
        <div className={styles.storyHeading}>
          <Reveal>
            <p className={styles.kicker}>The good that happens next</p>
            <h2 id="stories-title">Every community<br /><em>has a bridge.</em></h2>
          </Reveal>
          <Reveal className={styles.storyControls} delay={0.1}>
            <p>See how dental practices, specialists and home service teams use referral cards to turn a partner introduction into a follow-up they can track.</p>
          </Reveal>
        </div>
        <div className={styles.storyGrid}>
          {stories.map(story => (
            <a key={story.href} href={story.href} className={styles.storyCard} aria-label={story.category}>
              <span className={styles.storyImageWrap}>
                <Image src={story.image} alt={story.alt} title={story.alt} width={1200} height={800} sizes="(max-width: 700px) 86vw, 44vw" />
                <span className={styles.storyImageShade} />
                <span className={styles.storyCategory}>{story.category}</span>
                <span className={styles.storyOpen} aria-hidden="true"><ArrowRight size={17} /></span>
              </span>
              <div className={styles.storyCardCopy}>
                <h3>{story.title}</h3>
                <p>{story.detail}</p>
              </div>
            </a>
          ))}
        </div>
      </section>

      <PublicFaq items={publicFaqs["/"]} />

    </main>
  );
}
