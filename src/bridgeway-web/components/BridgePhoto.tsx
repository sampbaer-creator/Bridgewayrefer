"use client";
// Client component on purpose: server-rendered <img> elements become preload hints in every
// prefetched route payload, which made each page download the other pages' hero photos.
const widths = [480, 800, 1440, 1920] as const;

export default function BridgePhoto({ photo, alt = "", className, secondary = false }: {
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
      alt={alt}
      fetchPriority={secondary ? "low" : "high"}
      decoding={secondary ? "async" : undefined}
    />
  );
}
