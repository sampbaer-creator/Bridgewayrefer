"use client";
import { useEffect, useState, type CSSProperties } from "react";

const stepMs = 7000;

/**
 * Extra hero photos that cross-fade over the page's first photo every 7 seconds, Maven-style.
 * Drawn as CSS backgrounds so search engines and screen readers see only the original image.
 * A photo is only requested when it is the current or next slide.
 */
export default function RotatingPhotos({ photos }: { photos: string[] }) {
  // 0 shows the page's own photo underneath; 1..n show photos[n - 1].
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (photos.length === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(current => (current + 1) % (photos.length + 1));
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [photos.length]);

  return <>
    {photos.map((photo, i) => {
      const slide = i + 1;
      const load = slide <= index + 1 || (index === photos.length && slide === 1);
      const style = load ? {
        "--mm-slide-sm": `url(/photos/heroes/${photo}-800.webp)`,
        "--mm-slide-md": `url(/photos/heroes/${photo}-1440.webp)`,
        "--mm-slide-lg": `url(/photos/heroes/${photo}-1920.webp)`,
      } as CSSProperties : undefined;
      return <div key={photo} className={slide === index ? "mm-slide mm-on" : "mm-slide"} style={style} aria-hidden="true" />;
    })}
  </>;
}
