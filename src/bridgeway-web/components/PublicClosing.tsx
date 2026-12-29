import Link from "next/link";
import WalkthroughLink from "./WalkthroughLink";
import { accent } from "./Accent";

export default function PublicClosing({ title, description, secondary, accentWords = 1 }: {
  title: string;
  description?: string;
  secondary?: "See how it works" | "Request a walkthrough" | "Contact us";
  /** How many of the title's last words are set in the italic accent. */
  accentWords?: number;
}) {
  return <section className="public-closing" aria-labelledby="public-closing-title">
    <div className="mm-glow" aria-hidden="true"><span /><span /></div>
    <h2 id="public-closing-title">{accent(title, accentWords)}</h2>
    {description && <p>{description}</p>}
    <div className="public-closing-actions">
      <WalkthroughLink>Start Your Bridge</WalkthroughLink>
      {secondary === "See how it works" && <Link className="bw-text-link" href="/how-it-works">{secondary}</Link>}
      {secondary === "Request a walkthrough" && <WalkthroughLink className="bw-text-link" showArrow={false}>{secondary}</WalkthroughLink>}
      {secondary === "Contact us" && <Link className="bw-text-link" href="/contact">{secondary}</Link>}
    </div>
  </section>;
}
