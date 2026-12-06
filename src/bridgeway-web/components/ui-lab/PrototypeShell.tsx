"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotionPreference } from "../MotionProvider";
import { Layers, RotateCcw, Sparkles } from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";
import styles from "./PrototypeShell.module.css";
import { motionPreset } from "../../lib/motion";

type Prototype = "homepage" | "dashboard";

type LabControls = {
  showLabels: boolean;
  replayKey: number;
};

const LabContext = createContext<LabControls>({ showLabels: false, replayKey: 0 });

export function useLabControls() {
  return useContext(LabContext);
}

export function ComponentMarker({
  id,
  name,
  placement = "top-right",
}: {
  id: string;
  name: string;
  placement?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
}) {
  const { showLabels } = useLabControls();

  return (
    <AnimatePresence>
      {showLabels && (
        <motion.span
          className={`${styles.componentMarker} ${styles[`marker-${placement}`]}`}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
          aria-label={`Component ${id}: ${name}`}
        >
          <span>{id}</span>
          {name}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export default function PrototypeShell({
  active,
  glass = false,
  children,
}: {
  active: Prototype;
  glass?: boolean;
  children: ReactNode;
}) {
  const [showLabels, setShowLabels] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const reducedMotion = useReducedMotionPreference();

  return (
      <LabContext.Provider value={{ showLabels, replayKey }}>
        <div className="bw-ui-lab-root">
          <header className={styles.labNav}>
            <Link className={styles.labBrand} href="/ui-lab/homepage" aria-label="BridgeWay prototype lab home">
              <Image src="/brand-mark.png" alt="" width={34} height={34} priority />
              <span>
                <strong>BridgeWay</strong>
                <small>V3.1 experience lab</small>
              </span>
            </Link>

            <nav className={styles.prototypeSwitch} aria-label="Prototype screens">
              {([
                ["homepage", "/ui-lab/homepage", "Public site"],
                ["dashboard", "/ui-lab/dashboard", "Staff workspace"],
              ] as const).map(([id, href, label]) => (
                <Link
                  key={id}
                  href={href}
                  className={styles.prototypeLink}
                  aria-current={active === id ? "page" : undefined}
                >
                  {active === id && (
                    <motion.span
                      className={styles.activePill}
                      layoutId={reducedMotion ? undefined : "ui-lab-active-prototype"}
                      transition={reducedMotion ? motionPreset.instant : motionPreset.snappy}
                    />
                  )}
                  <span>{label}</span>
                </Link>
              ))}
            </nav>

            <div className={styles.labActions}>
              <span className={styles.previewStatus}>
                <span aria-hidden="true" />
                Local preview
              </span>
              {active === "dashboard" && (
                <Link className={styles.labAction}
                  href={glass ? "/ui-lab/dashboard" : "/ui-lab/dashboard?material=glass"}
                  aria-label={glass ? "View original dashboard" : "View glass dashboard"}>
                  <Layers size={15} aria-hidden="true" />
                  <span>{glass ? "Original" : "Glass"}</span>
                </Link>
              )}
              <button
                type="button"
                className={styles.labAction}
                onClick={() => setReplayKey((key) => key + 1)}
                aria-label="Replay prototype animations"
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Replay</span>
              </button>
              <button
                type="button"
                className={`${styles.labAction} ${showLabels ? styles.labActionActive : ""}`}
                onClick={() => setShowLabels((visible) => !visible)}
                aria-pressed={showLabels}
                aria-label="Toggle component names"
              >
                <Sparkles size={15} aria-hidden="true" />
                <span>Components</span>
              </button>
            </div>
          </header>
          {children}
          <span className={styles.srOnly} role="status" aria-live="polite">
            {showLabels ? "Component names shown" : "Component names hidden"}
          </span>
        </div>
      </LabContext.Provider>
  );
}
