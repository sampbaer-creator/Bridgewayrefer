import BridgePhoto from "./BridgePhoto";
import WalkthroughLink from "./WalkthroughLink";

export default function BridgeHero({ title, description, photo }: {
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
        <h1 id="bridge-hero-title">{title}</h1>
        <p>{description}</p>
        <WalkthroughLink />
      </div>
    </section>
  );
}
