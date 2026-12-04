import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

export default function WalkthroughLink({
  children = "Request a walkthrough",
  className = "editorial-button",
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <a className={className} href="#walkthrough">
      <span>{children}</span>
      <ArrowRight size={16} aria-hidden="true" />
    </a>
  );
}
