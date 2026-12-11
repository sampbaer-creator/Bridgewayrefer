import type { ReactNode } from "react";

/**
 * Sets the last `words` words of a heading in the serif italic accent.
 * The heading's text is unchanged: only an <em> is added around its ending.
 */
export function accent(title: string, words = 1): ReactNode {
  const parts = title.trimEnd().split(" ");
  if (words <= 0 || parts.length <= words) return title;
  const lead = parts.slice(0, -words).join(" ");
  const tail = parts.slice(-words).join(" ");
  return <>{lead} <em>{tail}</em></>;
}
