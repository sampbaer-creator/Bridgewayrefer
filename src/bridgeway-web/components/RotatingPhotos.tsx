"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";

const stepMs = 11000;

/**
 * Extra hero photos that cross-fade over the page's first photo every 11 seconds.
 * Drawn as CSS backgrounds so search engines and screen readers see only the original image.
 * A photo is only requested when it is the current or next slide.
 */
export default function RotatingPhotos({ photos }: { photos: string[] }) {
  // 0 shows the page's own photo underneath; 1..n show photos[n - 1].
  const [index, setIndex] = useState(0);

  const [started, setStarted] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const element = anchor.current;
    if (!element || !window.IntersectionObserver) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    let visible = false;
    const update = () => {
      setActive(visible && !document.hidden && !reduce.matches && !connection?.saveData);
      if (reduce.matches) setIndex(0);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(element);
    reduce.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      reduce.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  useEffect(() => {
    if (!active || !photos.length) return;
    const timer = window.setInterval(() => {
      setStarted(true);
      setIndex(current => (current + 1) % (photos.length + 1));
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [active, photos.length]);

  return <>
    {photos.map((photo, i) => {
      const slide = i + 1;
      const load = slide === index || slide === index - 1 || (active && slide === index + 1) || (index === 0 && slide === photos.length && started);
      const style = load ? {
        "--mm-slide-sm": `url(/photos/heroes/${photo}-800.webp)`,
        "--mm-slide-md": `url(/photos/heroes/${photo}-1440.webp)`,
        "--mm-slide-lg": `url(/photos/heroes/${photo}-1920.webp)`,
      } as CSSProperties : undefined;
      return <div ref={i === 0 ? anchor : undefined} key={photo} className={slide === index ? "mm-slide mm-on" : "mm-slide"} style={style} aria-hidden="true" />;
    })}
  </>;
}
