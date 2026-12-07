"use client";

import Image from "next/image";
import BridgePhoto from "./BridgePhoto";
import WalkthroughLink from "./WalkthroughLink";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "motion/react";
import { ArrowLeft, ArrowRight, Check, Nfc, X } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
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
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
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

export default function HomepageExperience() {
  const reducedMotion = useReducedMotion();
  const cardsRef = useRef<HTMLDivElement>(null);
  const caseDialogRef = useRef<HTMLDivElement>(null);
  const caseCloseRef = useRef<HTMLButtonElement>(null);
  const caseTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [demoStage, setDemoStage] = useState<"ready" | "form" | "sent">("ready");
  const [selectedStory, setSelectedStory] = useState<(typeof stories)[number] | null>(null);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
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


  return (
    <main
      id="main-content"
      className={`${styles.page} homepage-experience editorial`}
    >
      <section
        id="top"
        className={`${styles.hero} bw-hero-camera home-cover cover`}
        aria-labelledby="hero-title"
      >
        <div
          className={`${styles.heroPhoto} bw-hero-camera-photo home-cover-image`}
        >
          <BridgePhoto
            photo="bridge-home"
            alt="A suspension bridge over calm water at sunset"
            className={styles.heroImage}
          />
        </div>
        <div className={styles.heroShade} />
        <div className={`${styles.heroCopy} cover-copy`}>
          <h1 id="hero-title">
            <span className={styles.heroLine}>
              <motion.span
                initial={reducedMotion ? false : { opacity: 0, y: "72%" }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.27, ease: [0.2, 0.75, 0.25, 1] }}
              >
                Bridge the
              </motion.span>
            </span>
            {" "}
            <span className={styles.heroLine}>
              <motion.span
                className={styles.heroItalic}
                initial={reducedMotion ? false : { opacity: 0, y: "72%" }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.4, ease: [0.2, 0.75, 0.25, 1] }}
              >
                referral gap
              </motion.span>
            </span>
            {" "}
          </h1>
          <motion.p
            className={styles.heroDescription}
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.68 }}
          >
            Customers tap your NFC referral card to share their details. Your team sees who sent them and who owns the next call.
          </motion.p>
          <motion.div
            className={styles.heroActions}
            initial={reducedMotion ? false : { opacity: 0, y: 13 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.82 }}
          >
            <WalkthroughLink className="editorial-button public-nav-cta" showArrow={false}>
              Request a walkthrough
            </WalkthroughLink>
          </motion.div>
        </div>
      </section>

      <section className={styles.handoffSection} id="handoff-demo" aria-labelledby="handoff-title">
        <div className={styles.handoffHeading}>
          <Reveal>
            <p className={styles.kicker}>A SMALL TAP. A BIGGER CONNECTION.</p>
            <h2 id="handoff-title">From introduction<br /><em>to next step.</em></h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className={styles.handoffIntro}>
              Share a partner-specific NFC referral card. The request lands in your shared inbox with the partner recorded, so
              your team can assign the follow-up.
            </p>
          </Reveal>
        </div>
        <div className={styles.handoffDemo}>
          <div className={styles.beamStage}>
            <motion.svg
              key={`beam-${demoStage}`}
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
                    <motion.div
                      key="phone-sent"
                      className={styles.phoneScreen}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                    >
                      <div className={styles.phoneSentIcon}><Check size={23} aria-hidden="true" /></div>
                      <p className={styles.phoneKicker}>
                        PREVIEW COMPLETE
                      </p>
                      <h3>That was<br /><em>the first step.</em></h3>
                      <p className={styles.phoneText}>
                        This is only a sample. No referral has been submitted.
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
        </div>
      </section>

      <section className={styles.storySection} id="stories" aria-labelledby="stories-title">
        <div className={styles.storyHeading}>
          <Reveal>
            <p className={styles.kicker}>THE GOOD THAT HAPPENS NEXT</p>
            <h2 id="stories-title">Every community<br /><em>has a bridge.</em></h2>
          </Reveal>
          <Reveal className={styles.storyControls} delay={0.1}>
            <p>See how practices and home service teams turn a partner introduction into a follow-up they can track.</p>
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
              key={story.title}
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
              </span>
              <span className={styles.storyCardCopy}>
                <strong>{story.title}</strong>
                <span>Explore the story <ArrowRight size={14} aria-hidden="true" /></span>
              </span>
            </motion.button>
          ))}
        </div>
        <nav className={styles.storyIndustries} aria-label="Explore industries">
          <span>Explore by field</span>
          <div className={styles.storyIndustryLinks}>
            <a href="/industries/healthcare">Healthcare <ArrowRight size={14} aria-hidden="true" /></a>
            <a href="/industries/trades">Trades <ArrowRight size={14} aria-hidden="true" /></a>
          </div>
        </nav>
      </section>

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
