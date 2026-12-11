import Link from "next/link";
import WalkthroughLink from "./WalkthroughLink";

export default function PublicClosing({ title, description, secondary }: {
  title: string;
  description?: string;
  secondary?: "See how it works" | "Book a walkthrough" | "Contact us";
}) {
  return <section className="public-closing" aria-labelledby="public-closing-title">
    <h2 id="public-closing-title">{title}</h2>
    {description && <p>{description}</p>}
    <div className="public-closing-actions">
      <WalkthroughLink>Start Your Bridge</WalkthroughLink>
      {secondary === "See how it works" && <Link className="bw-text-link" href="/how-it-works">{secondary}</Link>}
      {secondary === "Book a walkthrough" && <WalkthroughLink className="bw-text-link" showArrow={false}>{secondary}</WalkthroughLink>}
      {secondary === "Contact us" && <Link className="bw-text-link" href="/contact">{secondary}</Link>}
    </div>
  </section>;
}
