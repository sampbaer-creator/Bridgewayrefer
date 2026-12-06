import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

export default function WalkthroughLink({
  children = "Request a walkthrough",
  className = "editorial-button",
  showArrow = true,
}: {
  children?: ReactNode;
  className?: string;
  showArrow?: boolean;
}) {
  return (
    <a className={className} href="#walkthrough">
      <span>{children}</span>
      {showArrow && <ArrowRight size={16} aria-hidden="true" />}
    </a>
  );
}
