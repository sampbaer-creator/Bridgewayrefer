"use client";

import Image from "next/image";
import BridgePhoto from "./BridgePhoto";
import WalkthroughLink from "./WalkthroughLink";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Mail,
  Menu,
  MessageCircle,
  Nfc,
  Sparkles,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { ComponentMarker, useLabControls } from "./ui-lab/PrototypeShell";
import styles from "./HomepageExperience.module.css";

const stories = [
  {
    title: "Care that carries through",
    category: "HEALTHCARE",
    image: "/photos/healthcare.jpg",
    alt: "Care team speaking with a patient in a bright room",
    detail:
      "A warm introduction, delivered to the right team with enough context to make the next step feel easy.",
  },
  {
    title: "A better way to build trust",
    category: "COMMUNITY",
    image: "/photos/office.jpg",
    alt: "Colleagues collaborating around a table",
    detail:
      "Give community partners a clear, human way to connect people with the help they need.",
  },
  {
    title: "The next step, made simple",
    category: "LOCAL SERVICES",
    image: "/photos/trades.jpg",
    alt: "Local service professional ready to help",
    detail:
      "Turn a conversation into a dependable handoff without losing the details that matter.",
  },
];

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const { replayKey } = useLabControls();
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      key={replayKey}
      className={className}
      initial={reducedMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.22 }}
      transition={{ duration: 0.65, delay, ease: [0.2, 0.75, 0.25, 1] }}
    >
      {children}
    </motion.div>
  );
}

export default function HomepageExperience({
  mode = "prototype",
}: {
  mode?: "prototype" | "production";
} = {}) {
  const { replayKey } = useLabControls();
  const reducedMotion = useReducedMotion();
  const cardsRef = useRef<HTMLDivElement>(null);
  const caseDialogRef = useRef<HTMLDivElement>(null);
  const caseCloseRef = useRef<HTMLButtonElement>(null);
  const caseTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [solutionsOpen, setSolutionsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [demoStage, setDemoStage] = useState<"ready" | "form" | "sent">("ready");
  const [selectedStory, setSelectedStory] = useState<(typeof stories)[number] | null>(null);
  const [walkthroughSent, setWalkthroughSent] = useState(false);
  const [toolbarMessage, setToolbarMessage] = useState("");

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSolutionsOpen(false);
        setMobileNavOpen(false);
        setSelectedStory(null);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  useEffect(() => {
    if (!selectedStory) return;
    const previousOverflow = document.body.style.overflow;
    const previousInert = new Map<HTMLElement, boolean>();
    document.body.style.overflow = "hidden";
    caseCloseRef.current?.focus();
    let branch: HTMLElement | null = caseDialogRef.current;
    while (branch?.parentElement) {
      const parent = branch.parentElement;
      for (const sibling of Array.from(parent.children)) {
        if (sibling === branch || !(sibling instanceof HTMLElement)) continue;
        previousInert.set(sibling, sibling.inert);
        sibling.inert = true;
      }
      if (parent === document.body) break;
      branch = parent;
    }
    return () => {
      document.body.style.overflow = previousOverflow;
      for (const [element, wasInert] of previousInert) element.inert = wasInert;
      caseTriggerRef.current?.focus();
    };
  }, [selectedStory]);

  const moveStories = (direction: -1 | 1) => {
    cardsRef.current?.scrollBy({
      left: direction * Math.min(cardsRef.current.clientWidth * 0.78, 440),
      behavior: reducedMotion ? "instant" : "smooth",
    });
  };

  const openStory = (
    story: (typeof stories)[number],
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    caseTriggerRef.current = event.currentTarget;
    setSelectedStory(story);
  };

  const submitWalkthrough = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setWalkthroughSent(true);
  };

  const copyPageLink = async () => {
    try {
      const path = mode === "production" ? "/" : "/ui-lab/homepage";
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setToolbarMessage(mode === "production" ? "Homepage link copied." : "Prototype link copied.");
    } catch (error) {
      console.error("Could not copy the page link.", error);
      setToolbarMessage("Clipboard access is unavailable in this browser.");
    }
  };

  return (
    <main
      id="main-content"
      className={`${styles.page} homepage-experience${mode === "production" ? " editorial" : ""}`}
    >
      {mode === "prototype" && (
      <header className={styles.siteNav}>
        <a className={styles.siteWordmark} href="#top" aria-label="BridgeWay home">
          <Image src="/brand-mark.png" alt="" width={35} height={35} />
          <span>BridgeWay</span>
        </a>
        <nav className={styles.desktopLinks} aria-label="Main navigation">
          <div className={styles.navDropdown}>
            <button
              type="button"
              className={styles.navLink}
              aria-expanded={solutionsOpen}
              aria-controls="solutions-menu"
              onClick={() => setSolutionsOpen((open) => !open)}
            >
              How it works <span className={styles.chevron} aria-hidden="true">⌄</span>
            </button>
            <AnimatePresence>
              {solutionsOpen && (
                <motion.div
                  id="solutions-menu"
                  className={styles.dropdownPanel}
                  initial={{ opacity: 0, y: -7, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -5, scale: 0.98 }}
                  transition={{ duration: 0.17 }}
                >
                  <a href="#handoff-demo" onClick={() => setSolutionsOpen(false)}>
                    <span>01</span> A thoughtful handoff
                  </a>
                  <a href="#stories" onClick={() => setSolutionsOpen(false)}>
                    <span>02</span> Built for real teams
                  </a>
                  <a href="#walkthrough" onClick={() => setSolutionsOpen(false)}>
                    <span>03</span> See BridgeWay in action
                  </a>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <a className={styles.navLink} href="#stories">Who we help</a>
          <a className={styles.navLink} href="#walkthrough">About</a>
        </nav>
        <a className={styles.navCta} href="#walkthrough">
          Let&apos;s talk <ArrowRight size={14} aria-hidden="true" />
        </a>
        <button
          type="button"
          className={styles.mobileMenuButton}
          aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen((open) => !open)}
        >
          {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <AnimatePresence>
          {mobileNavOpen && (
            <motion.nav
              className={styles.mobileMenu}
              aria-label="Mobile navigation"
              initial={{ opacity: 0, height: 0, y: -7 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0, y: -7 }}
              transition={{ duration: 0.2 }}
            >
              <a href="#handoff-demo" onClick={() => setMobileNavOpen(false)}>How it works</a>
              <a href="#stories" onClick={() => setMobileNavOpen(false)}>Who we help</a>
              <a href="#walkthrough" onClick={() => setMobileNavOpen(false)}>Let&apos;s talk</a>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      )}

      <section
        id="top"
        className={`${styles.hero} bw-hero-camera${mode === "production" ? " home-cover cover" : ""}`}
        aria-labelledby="hero-title"
      >
        <div
          className={`${styles.heroPhoto} bw-hero-camera-photo${mode === "production" ? " home-cover-image" : ""}`}
        >
          <BridgePhoto
            photo="bridge-home"
            alt={mode === "production" ? "A suspension bridge over calm water at sunset" : ""}
            className={styles.heroImage}
          />
        </div>
        <div className={styles.heroShade} />
        {mode === "prototype" && <div className={styles.heroGrain} aria-hidden="true" />}
        <div className={`${styles.heroCopy}${mode === "production" ? " cover-copy" : ""}`}>
          {mode === "prototype" && (
            <motion.p
              key={`eyebrow-${replayKey}`}
              className={styles.heroEyebrow}
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.15 }}
            >
              PEOPLE FIRST. ALWAYS.
            </motion.p>
          )}
          <h1 id="hero-title">
            <span className={styles.heroLine}>
              <motion.span
                key={`hero-a-${replayKey}`}
                initial={reducedMotion ? false : { opacity: 0, y: "72%" }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.27, ease: [0.2, 0.75, 0.25, 1] }}
              >
                {mode === "production" ? "Referrals" : "Every good"}
              </motion.span>
            </span>
            {" "}
            <span className={styles.heroLine}>
              <motion.span
                key={`hero-b-${replayKey}`}
                className={mode === "production" ? styles.heroItalic : undefined}
                initial={reducedMotion ? false : { opacity: 0, y: "72%" }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.4, ease: [0.2, 0.75, 0.25, 1] }}
              >
                {mode === "production" ? "Followed Through" : "connection"}
              </motion.span>
            </span>
            {" "}
            {mode === "prototype" && (
              <span className={styles.heroLine}>
                <motion.span
                  key={`hero-c-${replayKey}`}
                  className={styles.heroItalic}
                  initial={reducedMotion ? false : { opacity: 0, y: "72%" }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.53, ease: [0.2, 0.75, 0.25, 1] }}
                >
                  moves us forward.
                </motion.span>
              </span>
            )}
          </h1>
          <motion.p
            key={`hero-caption-${replayKey}`}
            className={styles.heroDescription}
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.68 }}
          >
            {mode === "production"
              ? "Customers tap your NFC card. Your team gets the referral and knows who should follow up."
              : "A more human way to connect people, partners, and the support that makes a difference."}
          </motion.p>
          <motion.div
            key={`hero-actions-${replayKey}`}
            className={styles.heroActions}
            initial={reducedMotion ? false : { opacity: 0, y: 13 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.82 }}
          >
            <WalkthroughLink className={styles.glassButton}>
              {mode === "production" ? "Request a walkthrough" : "See how it works"}
            </WalkthroughLink>
            <a className={styles.heroSecondary} href="#handoff-demo">
              Explore the handoff <ArrowDown size={14} aria-hidden="true" />
            </a>
          </motion.div>
        </div>
        <ComponentMarker id="04" name="Liquid Glass Button" />
      </section>

      <section className={styles.handoffSection} id="handoff-demo" aria-labelledby="handoff-title">
        <ComponentMarker id="06" name="Blur Fade" placement="top-left" />
        <div className={styles.handoffHeading}>
          <Reveal>
            <p className={styles.kicker}>A SMALL TAP. A BIGGER CONNECTION.</p>
            <h2 id="handoff-title">From introduction<br /><em>to next step.</em></h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className={styles.handoffIntro}>
              Share a simple NFC card. The right people receive the context they need, right when
              they need it.
            </p>
          </Reveal>
        </div>
        <div className={styles.handoffDemo}>
          <div className={styles.beamStage}>
            <motion.svg
              key={`beam-${replayKey}-${demoStage}`}
              className={styles.beamSvg}
              viewBox="0 0 760 270"
              preserveAspectRatio="none"
              role="img"
              aria-label="Animated referral handoff from a BridgeWay card to a phone"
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
                transition={{ duration: 1.45, ease: "easeInOut", delay: 0.2 }}
              />
            </motion.svg>
            <Reveal className={styles.nfcCardWrap}>
              <button
                type="button"
                className={styles.nfcCard}
                onClick={() => setDemoStage(demoStage === "ready" ? "form" : "ready")}
                aria-label={demoStage === "ready" ? "Tap the BridgeWay referral card" : "Reset the referral card demo"}
              >
                <span className={styles.nfcCardBrand}>
                  <Image src="/brand-mark-white.png" alt="" width={26} height={26} />
                  <span>BridgeWay</span>
                </span>
                <span className={styles.nfcCardPattern} aria-hidden="true" />
                <span className={styles.nfcCardFooter}>
                  <span>PEOPLE FIRST. ALWAYS.</span>
                  <Nfc size={20} aria-hidden="true" />
                </span>
                <span className={styles.tapHint}>
                  {demoStage === "ready" ? "Tap to try it" : "Tap to reset"}
                </span>
              </button>
            </Reveal>
            <div className={styles.beamPoint} aria-hidden="true" />
            <Reveal className={styles.phoneWrap} delay={0.12}>
              <div className={styles.phoneFrame} aria-label="Interactive iPhone referral preview">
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
                      <div className={styles.phoneMark}><Image src="/brand-mark.png" alt="" width={38} height={38} /></div>
                      <p className={styles.phoneKicker}>A MORE PERSONAL WAY TO CONNECT</p>
                      <h3>Good things<br /><em>start here.</em></h3>
                      <p className={styles.phoneText}>Tap a BridgeWay card to begin a warm, thoughtful referral.</p>
                      <button type="button" className={styles.phoneButton} onClick={() => setDemoStage("form")}>
                        Tap to begin <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </motion.div>
                  ) : demoStage === "form" ? (
                    mode === "production" ? (
                      <motion.div
                        key="phone-preview"
                        className={styles.phoneScreen}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                      >
                        <p className={styles.phoneKicker}>A GOOD PLACE TO START</p>
                        <h3>Let&apos;s make<br /><em>an intro.</em></h3>
                        <label className={styles.phoneField}>
                          Sample referral type
                          <select defaultValue="care">
                            <option value="care">Care and wellness</option>
                            <option value="community">Community support</option>
                            <option value="other">Something else</option>
                          </select>
                        </label>
                        <p className={styles.phoneText}>Preview only — nothing is sent or stored.</p>
                        <button type="button" className={styles.phoneButton} onClick={() => setDemoStage("sent")}>
                          Preview the handoff
                        </button>
                      </motion.div>
                    ) : (
                      <motion.form
                        key="phone-form"
                        className={styles.phoneScreen}
                        onSubmit={(event) => {
                          event.preventDefault();
                          setDemoStage("sent");
                        }}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                      >
                        <p className={styles.phoneKicker}>A GOOD PLACE TO START</p>
                        <h3>Let&apos;s make<br /><em>an intro.</em></h3>
                        <label className={styles.phoneField}>
                          Your name
                          <input required name="referrer" placeholder="Jordan" autoComplete="name" />
                        </label>
                        <label className={styles.phoneField}>
                          What would help?
                          <select name="support" defaultValue="care">
                            <option value="care">Care and wellness</option>
                            <option value="community">Community support</option>
                            <option value="other">Something else</option>
                          </select>
                        </label>
                        <button type="submit" className={styles.phoneButton}>Send a sample referral</button>
                      </motion.form>
                    )
                  ) : (
                    <motion.div
                      key="phone-sent"
                      className={styles.phoneScreen}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                    >
                      <div className={styles.phoneSentIcon}><Check size={23} aria-hidden="true" /></div>
                      <p className={styles.phoneKicker}>
                        {mode === "production" ? "PREVIEW COMPLETE" : "INTRODUCTION SENT"}
                      </p>
                      <h3>That was<br /><em>the first step.</em></h3>
                      <p className={styles.phoneText}>
                        {mode === "production"
                          ? "This is only a sample. No referral has been submitted."
                          : "A coordinator can now follow up with care. This is only a local preview."}
                      </p>
                      <button type="button" className={styles.phoneButton} onClick={() => setDemoStage("ready")}>Start again</button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </Reveal>
          </div>
          <div className={styles.demoCaption}>
            <span><b>01</b> Share a card</span>
            <span><b>02</b> Make an introduction</span>
            <span><b>03</b> Follow up with care</span>
          </div>
          <ComponentMarker id="01" name="Animated Beam" placement="top-left" />
          <ComponentMarker id="02" name="iPhone Mockup" placement="bottom-right" />
        </div>
      </section>

      <section className={styles.storySection} id="stories" aria-labelledby="stories-title">
        <div className={styles.storyHeading}>
          <Reveal>
            <p className={styles.kicker}>THE GOOD THAT HAPPENS NEXT</p>
            <h2 id="stories-title">Every community<br /><em>has a bridge.</em></h2>
          </Reveal>
          <Reveal className={styles.storyControls} delay={0.1}>
            <p>Stronger referrals begin with people who know where to turn.</p>
            <div className={styles.carouselButtons}>
              <button type="button" aria-label="Previous stories" onClick={() => moveStories(-1)}>
                <ArrowLeft size={17} />
              </button>
              <button type="button" aria-label="Next stories" onClick={() => moveStories(1)}>
                <ArrowRight size={17} />
              </button>
            </div>
          </Reveal>
        </div>
        <div className={styles.storyCarousel} ref={cardsRef} aria-label="Community stories">
          {stories.map((story, index) => (
            <motion.button
              key={`${story.title}-${replayKey}`}
              type="button"
              className={styles.storyCard}
              onClick={(event) => openStory(story, event)}
              aria-haspopup="dialog"
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ delay: index * 0.09, duration: 0.55 }}
              whileHover={reducedMotion ? undefined : { y: -5 }}
            >
              <span className={styles.storyImageWrap}>
                <Image src={story.image} alt={story.alt} fill sizes="(max-width: 700px) 82vw, 31vw" />
                <span className={styles.storyImageShade} />
                <span className={styles.storyCategory}>{story.category}</span>
                <span className={styles.storyOpen} aria-hidden="true"><ArrowRight size={17} /></span>
                {index === 0 && <ComponentMarker id="05" name="Interactive Hover Button" placement="bottom-left" />}
              </span>
              <span className={styles.storyCardCopy}>
                <strong>{story.title}</strong>
                <span>Explore the story <ArrowRight size={14} aria-hidden="true" /></span>
              </span>
            </motion.button>
          ))}
        </div>
        <ComponentMarker id="03" name="Apple Cards Carousel" />
      </section>

      <section className={styles.quoteSection}>
        <Reveal className={styles.quoteContent}>
          <div className={styles.quoteMark} aria-hidden="true">“</div>
          <p>It&apos;s not just a referral.<br /><em>It&apos;s a relationship.</em></p>
          <span>THE BRIDGEWAY APPROACH</span>
        </Reveal>
        <div className={styles.quoteImage}>
          <Image
            src="/photos/referral-handoff.jpg"
            alt="Two people meeting for a supportive conversation"
            fill
            sizes="(max-width: 800px) 100vw, 50vw"
          />
        </div>
      </section>

      {mode === "production" && (
        <section className="industry-section" aria-labelledby="industries-title">
          <Reveal>
            <h2 id="industries-title">Who we work with</h2>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="industry-grid">
              {[
                ["healthcare", "Healthcare", "From the referring office to the team scheduling the visit."],
                ["trades", "Trades", "From a contractor’s introduction to the next service call."],
              ].map(([slug, title, copy]) => (
                <a key={slug} href={`/industries/${slug}`}>
                  <Image
                    src={`/photos/${slug}.jpg`}
                    width={720}
                    height={450}
                    alt=""
                    sizes="(max-width: 720px) 100vw, 45vw"
                  />
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </a>
              ))}
            </div>
          </Reveal>
        </section>
      )}

      {mode === "prototype" && (
      <section className={styles.walkthroughSection} id="walkthrough" aria-labelledby="walkthrough-title">
        <Reveal className={styles.walkthroughCopy}>
          <p className={styles.kicker}>LET&apos;S BUILD A BETTER BRIDGE</p>
          <h2 id="walkthrough-title">Good work<br /><em>starts together.</em></h2>
          <p>Tell us a little about your team. We&apos;ll show you how thoughtful referrals can fit the way you already work.</p>
          <div className={styles.walkthroughAside}>
            <span><Sparkles size={16} aria-hidden="true" /> Personal to your team</span>
            <span><MessageCircle size={16} aria-hidden="true" /> A real conversation</span>
          </div>
        </Reveal>
        <Reveal className={styles.walkthroughFormWrap} delay={0.1}>
          {walkthroughSent ? (
            <motion.div
              className={styles.walkthroughSuccess}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              role="status"
            >
              <span><Check size={21} aria-hidden="true" /></span>
              <h3>Thanks for starting the conversation.</h3>
              <p>This prototype keeps your response on this device and does not send it anywhere.</p>
              <button type="button" onClick={() => setWalkthroughSent(false)}>Back to the sample form</button>
            </motion.div>
          ) : (
            <form className={styles.walkthroughForm} onSubmit={submitWalkthrough}>
              <div className={styles.formHeading}>
                <span>01 / 02</span>
                <span>Walkthrough request</span>
              </div>
              <label>
                Your name
                <input required name="name" placeholder="Name" autoComplete="name" />
              </label>
              <label>
                Work email
                <input required name="email" type="email" placeholder="you@organization.org" autoComplete="email" />
              </label>
              <label>
                Your organization
                <input name="organization" placeholder="Organization name" autoComplete="organization" />
              </label>
              <button className={styles.formSubmit} type="submit">
                <span>Request a walkthrough</span> <ArrowRight size={17} aria-hidden="true" />
              </button>
              <p className={styles.formPrivacy}>Preview only — form submissions are not sent or stored.</p>
            </form>
          )}
        </Reveal>
      </section>
      )}

      {mode === "prototype" && (
      <footer className={styles.footer}>
        <div className={styles.footerBrand}>
          <a className={styles.siteWordmark} href="#top">
            <Image src="/brand-mark.png" alt="" width={34} height={34} />
            <span>BridgeWay</span>
          </a>
          <p>Better referrals. Stronger communities.</p>
        </div>
        <div className={styles.footerLinks}>
          <a href="#handoff-demo">How it works</a>
          <a href="#stories">Who we help</a>
          <a href="#walkthrough">Get in touch</a>
        </div>
        <div className={styles.iconToolbar} aria-label="Quick actions">
          <a href="mailto:hello@bridgeway.example" aria-label="Email BridgeWay" title="Email BridgeWay">
            <Mail size={17} aria-hidden="true" />
          </a>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" })} aria-label="Back to top" title="Back to top">
            <ArrowUp size={17} aria-hidden="true" />
          </button>
          <button type="button" onClick={copyPageLink} aria-label="Copy prototype link" title="Copy prototype link">
            {toolbarMessage === "Prototype link copied." ? <Check size={17} /> : <Copy size={17} />}
          </button>
          <span className={styles.toolbarStatus} role="status" aria-live="polite">{toolbarMessage}</span>
        </div>
        <ComponentMarker id="07" name="Animated Icon Toolbar" placement="bottom-right" />
        <div className={styles.footerBottom}>
          <span>© 2025 BridgeWay · Prototype preview</span>
          <span>Thoughtful connections, made simpler.</span>
        </div>
      </footer>
      )}

      <AnimatePresence>
        {selectedStory && (
          <motion.div
            className={styles.storyDialogBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setSelectedStory(null);
            }}
          >
            <motion.div
              ref={caseDialogRef}
              className={styles.storyDialog}
              role="dialog"
              aria-modal="true"
              aria-labelledby="story-dialog-title"
              layoutId={`story-card-${selectedStory.title}`}
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              onKeyDown={(event) => {
                if (event.key !== "Tab") return;
                const focusable = Array.from(
                  event.currentTarget.querySelectorAll<HTMLElement>(
                    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
                  ),
                ).filter((element) => element.getClientRects().length > 0);
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (!first || !last) {
                  event.preventDefault();
                  event.currentTarget.focus();
                } else if (event.shiftKey && document.activeElement === first) {
                  event.preventDefault();
                  last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault();
                  first.focus();
                }
              }}
            >
              <div className={styles.dialogImage}>
                <Image src={selectedStory.image} alt={selectedStory.alt} fill sizes="(max-width: 680px) 100vw, 580px" />
                <button ref={caseCloseRef} type="button" className={styles.dialogClose} onClick={() => setSelectedStory(null)} aria-label="Close story">
                  <X size={18} />
                </button>
              </div>
              <div className={styles.dialogCopy}>
                <p className={styles.kicker}>{selectedStory.category}</p>
                <h2 id="story-dialog-title">{selectedStory.title}</h2>
                <p>{selectedStory.detail}</p>
                <a className={styles.textLink} href="#walkthrough" onClick={() => setSelectedStory(null)}>
                  Start a conversation <ArrowRight size={15} aria-hidden="true" />
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
