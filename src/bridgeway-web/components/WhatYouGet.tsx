"use client";

import { Check, Nfc, Upload } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import WalkthroughLink from "./WalkthroughLink";
import styles from "./WhatYouGet.module.css";

const materials = [
  { id: "metal", label: "Metal", detail: "Brushed metal with your logo engraved into the face.", className: styles.metal },
  { id: "wood", label: "Wood", detail: "Natural wood grain with your logo engraved into the surface.", className: styles.wood },
  { id: "plastic", label: "Plastic", detail: "Smooth plastic with your logo printed in full color.", className: styles.plastic },
] as const;

type MaterialId = (typeof materials)[number]["id"];

const dashboardPoints = [
  ["Submissions", "Every referral your partners send, by month."],
  ["Referral link opens", "How often people tap a card or open a shared link."],
  ["Completed referrals", "Referrals your team followed up and finished."],
  ["Needs attention", "New or overdue referrals that still need a call."],
];

const MAX_LOGO_BYTES = 5 * 1024 * 1024;

export default function WhatYouGet() {
  const [materialId, setMaterialId] = useState<MaterialId>("metal");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState("");
  const [businessName, setBusinessName] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const material = materials.find(item => item.id === materialId) ?? materials[0];

  // The logo stays in this browser tab: it is shown from a local object URL and never uploaded.
  useEffect(() => () => { if (logoUrl) URL.revokeObjectURL(logoUrl); }, [logoUrl]);

  const chooseLogo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(file.type)) {
      setLogoError("Choose a PNG, JPEG, WebP or SVG image.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError("Choose an image up to 5 MB.");
      return;
    }
    setLogoError("");
    setLogoUrl(URL.createObjectURL(file));
  };

  const name = businessName.trim() || "Your Business";

  return <main id="main-content" className={styles.page}>
    <header className={styles.intro}>
      <p className={styles.kicker}>WHAT YOU GET</p>
      <h1>See it before<br /><em>you sign up.</em></h1>
      <p>The dashboard your team works from every day, and NFC referral cards made with your logo for every partner who sends people your way.</p>
    </header>

    <section className={styles.section} aria-labelledby="dashboard-title">
      <div className={styles.sectionHead}>
        <div>
          <p className={styles.kicker}>YOUR DASHBOARD</p>
          <h2 id="dashboard-title">Know where every<br /><em>referral stands.</em></h2>
        </div>
        <ul className={styles.points}>
          {dashboardPoints.map(([label, text]) => <li key={label}><Check size={15} aria-hidden="true" /><span><b>{label}.</b> {text}</span></li>)}
        </ul>
      </div>
      <figure className={styles.browser}>
        <div className={styles.browserBar} aria-hidden="true"><span /><span /><span /><b>bridgewayrefer.com/staff</b></div>
        <iframe className={styles.frame} src="/preview/dashboard" title="Sample BridgeWay dashboard with example numbers" loading="lazy" />
        <figcaption>Sample data. This is the same Overview your team signs in to. Try the month picker and chart controls.</figcaption>
      </figure>
    </section>

    <section className={`${styles.section} ${styles.cardSection}`} aria-labelledby="cards-title">
      <div className={styles.sectionHead}>
        <div>
          <p className={styles.kicker}>NFC REFERRAL CARDS</p>
          <h2 id="cards-title">Your logo,<br /><em>in your partners&apos; hands.</em></h2>
        </div>
        <p className={styles.lead}>Choose metal, wood or plastic. Each card carries your logo and is tied to the partner who hands it out, so every tap shows up on your dashboard under the right name.</p>
      </div>

      <div className={styles.cardLayout}>
        <div className={styles.cardStage}>
          <div key={material.id} className={`${styles.card} ${material.className}`} role="img"
            aria-label={`${material.label} NFC referral card with ${logoUrl ? "your uploaded logo" : "a sample logo"} and the name ${name}`}>
            <span className={styles.cardLogo}>
              {logoUrl
                // eslint-disable-next-line @next/next/no-img-element -- a local object URL cannot go through next/image
                ? <img src={logoUrl} alt="" />
                : <span className={styles.logoPlaceholder} aria-hidden="true">LOGO</span>}
            </span>
            <span className={styles.cardFoot}>
              <span className={styles.cardName}>{name}</span>
              <Nfc size={22} aria-hidden="true" />
            </span>
          </div>
        </div>

        <div className={styles.controls}>
          <fieldset className={styles.materials}>
            <legend>Material</legend>
            {materials.map(item => <button key={item.id} type="button" aria-pressed={item.id === materialId} onClick={() => setMaterialId(item.id)}>
              <span className={`${styles.swatch} ${item.className}`} aria-hidden="true" />
              <span><b>{item.label}</b><small>{item.detail}</small></span>
            </button>)}
          </fieldset>

          <div className={styles.logoPicker}>
            <p className={styles.controlLabel}>Preview your logo</p>
            <label className={styles.nameField}>
              <span>Business name</span>
              <input value={businessName} onChange={event => setBusinessName(event.target.value)} maxLength={40} placeholder="Your Business" />
            </label>
            <div className={styles.logoButtons}>
              <button type="button" className={styles.uploadButton} onClick={() => fileInput.current?.click()}>
                <Upload size={15} aria-hidden="true" /> {logoUrl ? "Choose another logo" : "Add your logo"}
              </button>
              {logoUrl && <button type="button" className={styles.clearButton} onClick={() => setLogoUrl(null)}>Remove</button>}
            </div>
            <input ref={fileInput} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={chooseLogo} tabIndex={-1} aria-hidden="true" />
            <p className={styles.note} role={logoError ? "alert" : undefined}>{logoError || "Your logo stays on your device. Nothing is uploaded."}</p>
          </div>
        </div>
      </div>
    </section>

    <section className={styles.cta} aria-labelledby="cta-title">
      <h2 id="cta-title">Want to see it with <em>your</em> numbers?</h2>
      <p>Book a 20-minute walkthrough. We&apos;ll set up a sample card for your business and show you where each referral lands.</p>
      <WalkthroughLink className="editorial-button public-nav-cta" showArrow={false}>Request a walkthrough</WalkthroughLink>
    </section>
  </main>;
}
