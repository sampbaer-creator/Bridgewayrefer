"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { publicPaths } from "../lib/site";

const targets = [
  "main.referral-landing .referral-story-copy, main.referral-landing .referral-story-panel",
  "main.referral-landing .product-journey > :is(h2, .eyebrow, a)",
  "main.editorial:not(.homepage-experience) .industry-grid > a",
  "main.bw-page > section",
  ".bw-contact-grid > .card",
  ".walkthrough > *",
  ".editorial-article > *, .bw-doc > *, .journey-grid > article",
].join(", ");

export default function ScrollReveal() {
  const path = usePathname();
  const previousPath = useRef(path);
  useEffect(() => {
    const navigated = previousPath.current !== path;
    previousPath.current = path;
    if (!navigated || !publicPaths.includes(path)) return;
    const page = document.getElementById("main-content");
    page?.classList.add("public-page-arrived");
    return () => page?.classList.remove("public-page-arrived");
  }, [path]);

  useEffect(() => {
    if (!publicPaths.includes(path) || typeof window.IntersectionObserver !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = Array.from(document.querySelectorAll<HTMLElement>(targets))
      .filter(element => element.getBoundingClientRect().top > window.innerHeight * 0.9);

    // Start below the viewport so the first transform cannot move visible content.
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.classList.add("is-revealed");
        observer.unobserve(target);
      }
    }, { rootMargin: "0px 0px -16px 0px" });

    items.forEach(element => observer.observe(element));
    return () => {
      observer.disconnect();
      items.forEach(element => element.classList.remove("is-revealed"));
    };
  }, [path]);
  return null;
}
