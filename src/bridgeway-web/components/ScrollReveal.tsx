"use client";
import { useEffect } from "react";
import { usePathname } from "../lib/location";
import { publicPaths } from "../lib/site";

const targets = [
  ".marketing-industry",
  "main.bw-page > section",
  ".walkthrough > *",
].join(", ");

export default function ScrollReveal() {
  const path = usePathname();
  useEffect(() => {
    if (!publicPaths.includes(path) || typeof window.IntersectionObserver !== "function") return;
    const items = Array.from(document.querySelectorAll<HTMLElement>(targets))
      .filter(element => element.getBoundingClientRect().top > window.innerHeight * 0.9);

    // Start below the viewport so the first transform cannot move visible content.
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        if (target.getBoundingClientRect().top >= window.innerHeight) {
          target.classList.add("is-revealed");
        }
        observer.unobserve(target);
      }
    }, { rootMargin: "0px 0px 96px 0px" });

    items.forEach(element => observer.observe(element));
    return () => {
      observer.disconnect();
      items.forEach(element => element.classList.remove("is-revealed"));
    };
  }, [path]);
  return null;
}
