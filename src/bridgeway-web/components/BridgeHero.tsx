import BridgePhoto from "./BridgePhoto";
import HeroCables from "./HeroCables";
import RotatingPhotos from "./RotatingPhotos";
import { accent } from "./Accent";

export default function BridgeHero({ keyword, title, description, photo, rotate = [], accentWords = 1 }: {
  keyword: string;
  title: string;
  description: string;
  photo: string;
  /** Extra photos that cross-fade over the first one every 7 seconds. */
  rotate?: string[];
  /** How many of the title's last words are set in the italic accent. */
  accentWords?: number;
}) {
  return (
    <section className="bw-bridge-hero mm-hero" aria-labelledby="bridge-hero-title">
      <div className="mm-hero-frame">
        <div className="bw-bridge-hero-photo mm-hero-photo">
          <BridgePhoto photo={photo} />
          <RotatingPhotos photos={rotate} />
        </div>
        <div className="mm-hero-shade" />
        <HeroCables />
        <div className="bw-bridge-hero-copy mm-hero-copy">
          <h1 className="public-eyebrow">{keyword}</h1>
          <h2 id="bridge-hero-title">{accent(title, accentWords)}</h2>
          <p>{description}</p>
        </div>
      </div>
    </section>
  );
}
