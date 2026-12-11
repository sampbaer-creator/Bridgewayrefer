import BridgePhoto from "./BridgePhoto";
import WalkthroughLink from "./WalkthroughLink";

export default function BridgeHero({ keyword, title, description, photo }: {
  keyword: string;
  title: string;
  description: string;
  photo: string;
}) {
  return (
    <section className="bw-bridge-hero bw-hero-camera" aria-labelledby="bridge-hero-title">
      <div className="bw-bridge-hero-photo bw-hero-camera-photo">
        <BridgePhoto photo={photo} />
      </div>
      <div className="bw-bridge-hero-copy">
        <h1 className="public-eyebrow">{keyword}</h1>
        <h2 id="bridge-hero-title">{title}</h2>
        <p>{description}</p>
        <WalkthroughLink />
      </div>
    </section>
  );
}
