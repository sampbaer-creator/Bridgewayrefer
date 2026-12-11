import type { CSSProperties } from "react";
import HeroCables from "./HeroCables";
import RotatingPhotos from "./RotatingPhotos";

/**
 * Decorative framed bridge photo at the top of pages without a photo hero.
 * Drawn as a CSS background (not an <img>) so the page's images and search snapshot stay unchanged.
 */
export default function PagePhoto({ photo, rotate = [] }: { photo: string; rotate?: string[] }) {
  const at = (w: number) => `url(/photos/heroes/${photo}-${w}.webp)`;
  const style = {
    "--mm-band-sm": at(800),
    "--mm-band-md": at(1440),
    "--mm-band-lg": at(1920),
  } as CSSProperties;
  return (
    <div className="mm-band" aria-hidden="true">
      <div className="mm-hero-photo mm-band-photo" style={style} />
      <div className="mm-hero-photo"><RotatingPhotos photos={rotate} /></div>
      <div className="mm-band-shade" />
      <HeroCables />
    </div>
  );
}
