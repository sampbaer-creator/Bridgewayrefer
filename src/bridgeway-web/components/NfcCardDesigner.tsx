"use client";

import { RotateCcw, Repeat2, Upload } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import NfcCard from "./NfcCard";
import { cardMaterials, materialById, type CardMaterial } from "../lib/card-materials";
import { DEFAULT_DEMO_CARD, readDemoCard, writeDemoCard, type DemoCard } from "../lib/sample-dashboard";
import { trackEvent } from "../lib/analytics";
import styles from "./NfcCardDesigner.module.css";

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

/**
 * Design a sample card. Everything stays in this browser tab: the logo is read locally and kept
 * in sessionStorage so the product tour and sample dashboard can show it. Nothing is uploaded,
 * and only the material choice (never the name or the logo) is counted in analytics.
 */
export default function NfcCardDesigner() {
  const [card, setCard] = useState<DemoCard>(DEFAULT_DEMO_CARD);
  const [side, setSide] = useState<"front" | "back">("front");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const material = materialById(card.material);

  useEffect(() => { setCard(readDemoCard()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) writeDemoCard(card); }, [card, loaded]);

  const chooseMaterial = (id: CardMaterial["id"]) => {
    setCard(value => ({ ...value, material: id }));
    trackEvent("nfc_material_select", { material: id });
  };

  const chooseLogo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) { setError("Choose a PNG, JPEG, WebP or SVG image."); return; }
    if (file.size > MAX_LOGO_BYTES) { setError("Choose an image up to 2 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string" || !reader.result.startsWith("data:image/")) { setError("That image could not be read."); return; }
      setError("");
      setCard(value => ({ ...value, logo: reader.result as string }));
      setSide("front");
      trackEvent("logo_preview_complete", { material: card.material });
    };
    reader.onerror = () => setError("That image could not be read.");
    reader.readAsDataURL(file);
  };

  const reset = () => { setCard(DEFAULT_DEMO_CARD); setSide("front"); setError(""); };

  return <div className={styles.designer}>
    <div className={styles.preview}>
      <NfcCard material={material.id} name={card.name} logo={card.logo} side={side} interactive onFlip={() => setSide(s => s === "front" ? "back" : "front")} />
      <div className={styles.previewBar}>
        <div className={styles.sides} role="group" aria-label="Card side">
          {(["front", "back"] as const).map(value => <button key={value} type="button" aria-pressed={side === value} onClick={() => setSide(value)}>{value === "front" ? "Front" : "Back"}</button>)}
        </div>
        <button type="button" className={styles.flip} onClick={() => setSide(s => s === "front" ? "back" : "front")}><Repeat2 size={15} aria-hidden="true" /> Flip card</button>
      </div>
      <p className={styles.hint}>On a phone, swipe the card sideways to turn it over.</p>
    </div>

    <form className={styles.controls} onSubmit={event => event.preventDefault()} aria-label="Card designer">
      <fieldset className={styles.materials}>
        <legend>Material</legend>
        {cardMaterials.map(item => <button key={item.id} type="button" aria-pressed={item.id === material.id} onClick={() => chooseMaterial(item.id)}>
          <span className={styles.swatch} data-material={item.id} aria-hidden="true" />
          <span><b>{item.label}</b><small>{item.logoTreatment}</small></span>
        </button>)}
      </fieldset>
      {/* Only confirmed finishes are listed (lib/card-materials.ts). Add a picker here once a material has more than one. */}
      <p className={styles.finishNote}>Finish: <b>{material.finishes.filter(finish => finish.confirmed).map(finish => finish.label).join(", ")}</b></p>

      <label className={styles.field}>
        <span>Business name</span>
        <input value={card.name} onChange={event => setCard(value => ({ ...value, name: event.target.value.slice(0, 40) }))} maxLength={40} autoComplete="organization" />
      </label>

      <div className={styles.field}>
        <span id="logo-label">Business logo</span>
        <div className={styles.logoRow}>
          <button type="button" className={styles.primary} aria-describedby="logo-note" onClick={() => fileInput.current?.click()}>
            <Upload size={15} aria-hidden="true" /> {card.logo ? "Replace logo" : "Add your logo"}
          </button>
          {card.logo && <button type="button" className={styles.secondary} onClick={() => setCard(value => ({ ...value, logo: null }))}>Remove logo</button>}
        </div>
        <input ref={fileInput} className="sr-only" type="file" accept={LOGO_TYPES.join(",")} onChange={chooseLogo} tabIndex={-1} aria-labelledby="logo-label" />
        <p id="logo-note" className={styles.note} role={error ? "alert" : undefined}>
          {error || "PNG, JPEG, WebP or SVG up to 2 MB. A transparent PNG or SVG looks best. Your logo stays in this browser and is never uploaded."}
        </p>
      </div>

      <button type="button" className={styles.reset} onClick={reset}><RotateCcw size={14} aria-hidden="true" /> Reset design</button>
    </form>
  </div>;
}
