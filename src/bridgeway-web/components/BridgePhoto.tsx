"use client";
// Client component on purpose: server-rendered <img> elements become preload hints in every
// prefetched route payload, which made each page download the other pages' hero photos.
const widths = [480, 800, 1440, 1920] as const;

/** Describes each hero photo, used when the page does not pass its own alt text. */
const descriptions: Record<string, string> = {
  "bridge-article-forth": "A red cantilever rail bridge over an estuary at sunset",
  "bridge-article-lift": "A vertical lift bridge over a harbour on a misty morning",
  "bridge-article-night": "A steel arch bridge reflected in still water at dusk",
  "bridge-article-verrazzano": "A long suspension bridge seen from below at the water's edge",
  "bridge-blog": "An old stone arch bridge over a rocky mountain stream",
  "bridge-contact": "A moss-covered stone footbridge over a quiet forest river",
  "bridge-dashboard": "A curving steel walkway through tall forest trees",
  "bridge-dental": "A green steel arch bridge spanning a wooded river gorge",
  "bridge-healthcare": "A suspension bridge over calm water at sunset",
  "bridge-home": "A suspension bridge over calm water at sunset",
  "bridge-how-it-works": "A rope bridge between two cliffs above the clouds",
  "bridge-nfc-cards": "Stone bridge arches reflected in misty water",
  "bridge-pricing": "A suspension bridge across a wide river valley in autumn",
  "bridge-privacy": "A stone arch bridge over a forest stream",
  "bridge-referral-software": "A cable-stayed bridge stretching over the sea at dawn",
  "bridge-security": "A long pedestrian suspension bridge leading into forested mountains",
  "bridge-terms": "A stone footbridge in a green park under a large tree",
  "bridge-trades": "A cable-stayed highway bridge over blue water",
};

export default function BridgePhoto({ photo, alt, className, secondary = false }: {
  photo: string;
  alt?: string;
  className?: string;
  /** A later photo in a hero cycle: loads after the first one instead of competing with it. */
  secondary?: boolean;
}) {
  const source = (width: number) => `/photos/heroes/${photo}-${width}.webp`;
  return (
    <img
      className={className}
      src={source(800)}
      srcSet={widths.map(width => `${source(width)} ${width}w`).join(", ")}
      sizes="100vw"
      width={800}
      height={450}
      alt={alt ?? descriptions[photo] ?? "A bridge landscape"}
      title={alt ?? descriptions[photo] ?? "A bridge landscape"}
      fetchPriority={secondary ? "low" : "high"}
      decoding={secondary ? "async" : undefined}
    />
  );
}
