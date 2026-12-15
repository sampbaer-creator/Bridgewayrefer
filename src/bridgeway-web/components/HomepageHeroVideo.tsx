"use client";

import { useEffect, useRef, useState } from "react";

// Opening footage: Fred Films via Pexels, video 19065825. Trimmed and graded.
export default function HomepageHeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const eligible = matchMedia("(min-width: 769px) and (prefers-reduced-motion: no-preference)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    let onscreen = false;
    function sync() {
      if (!video) return;
      if (!eligible.matches || connection?.saveData) {
        setVisible(false);
        if (video.hasAttribute("src")) {
          video.removeAttribute("src");
          video.load();
        }
        return;
      }
      if (!onscreen || document.hidden || document.readyState !== "complete") {
        video.pause();
        return;
      }
      if (!video.hasAttribute("src")) video.src = "/photos/heroes/bridge-loop.mp4";
      void video.play().catch(() => {});
    }
    const observer = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      sync();
    });
    observer.observe(video);
    eligible.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("load", sync);
    return () => {
      observer.disconnect();
      eligible.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("load", sync);
      video.pause();
    };
  }, []);
  return <video ref={ref} muted playsInline loop preload="none" aria-hidden="true"
    onPlaying={() => setVisible(true)} onError={() => setVisible(false)}
    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover",
      opacity: visible ? 1 : 0, transition: "opacity 800ms ease", pointerEvents: "none" }} />;
}
