"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { publicPaths } from "../lib/site";

/*
 * Scroll motion for the public site, modelled on Maven Clinic's timings:
 *  - section headings rise word by word from a 5px blur (0.03s apart) when 85% up the screen;
 *  - text, cards and lists fade in over 0.8s when 90% up the screen, lists one item after another;
 *  - product demos (card, phone, dashboard) come into focus from a 10px blur;
 *  - numbers count up once (1.6s), with any ring around them drawing at the same time.
 * Only content that starts below the fold is hidden first, so nothing visible ever flickers.
 * It changes markup only after hydration and never changes any text.
 */

const headingSelector = "main h2:not(.sr-only), main .public-headline";
const skip = ".mm-hero, [data-no-reveal], header[class*='hero'], [class*='heroCopy'], [class*='phoneScreen'], dialog";
const blockSelector = [
  "main section > *", "main article > *", "main aside > *", "main .bw-doc > *",
  "main.editorial-article > *", "main [class*='inner'] > *", "main .public-closing > *",
].join(", ");
const widgetSelector = "[class*='phoneWrap'], [class*='nfcCardWrap'], [class*='materialStage'], [class*='cardLink'], [class*='browser'], [class*='heroVisual'], .mm-swap";
const listLike = "ul, ol, .public-tile-grid, .public-faq-items, .bw-pricing-grid, .bw-contact-grid, [class*='Grid'], [class*='features'], [class*='materials'], [class*='notes'], [class*='pair'], [class*='demoCaption']";

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

function splitWords(heading: HTMLElement) {
  if (heading.dataset.mmSplit) return;
  heading.dataset.mmSplit = "";
  let index = 0;
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    const parts = (node.nodeValue ?? "").split(/(\s+)/);
    if (parts.every(part => !part.trim())) continue;
    const fragment = document.createDocumentFragment();
    for (const part of parts) {
      if (!part) continue;
      if (!part.trim()) { fragment.append(part); continue; }
      const word = document.createElement("span");
      word.className = "mm-w";
      word.style.setProperty("--i", String(index++));
      word.textContent = part;
      fragment.append(word);
    }
    node.replaceWith(fragment);
  }
  heading.classList.add("mm-split");
}

function countUp(element: HTMLElement) {
  const match = /^(\D*)(\d+)(\D*)$/.exec(element.textContent ?? "");
  if (!match) return;
  const [, before, digits, after] = match;
  const target = Number(digits);
  const start = performance.now();
  element.style.setProperty("min-width", `${element.getBoundingClientRect().width}px`);
  const frame = (now: number) => {
    const t = Math.min(1, (now - start) / 1600);
    element.textContent = `${before}${Math.round(target * ease(t))}${after}`;
    if (t < 1) requestAnimationFrame(frame);
    else element.style.removeProperty("min-width");
  };
  requestAnimationFrame(frame);
}

/** Wraps the number in phrases such as "20-minute" so it can count up. Text stays identical. */
function wrapInlineNumbers(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const found: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (/\b\d+-minute\b/.test(node.nodeValue ?? "") && !node.parentElement?.closest(".mm-count")) found.push(node);
  }
  return found.map(node => {
    const value = node.nodeValue ?? "";
    const match = /\b(\d+)-minute\b/.exec(value)!;
    const at = match.index;
    const number = document.createElement("span");
    number.className = "mm-count";
    number.textContent = match[1];
    node.replaceWith(value.slice(0, at), number, value.slice(at + match[1].length));
    return number;
  });
}

export default function SiteMotion() {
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
    const fold = window.innerHeight * 0.88;
    const below = (element: Element) => element.getBoundingClientRect().top > fold;
    const usable = (element: Element) => !element.closest(skip) && element.getClientRects().length > 0;
    const pending = new Set<HTMLElement>();

    const hide = (element: HTMLElement, kind: string, order = 0) => {
      if (pending.has(element)) return;
      element.dataset.mm = kind;
      element.style.setProperty("--mm-order", String(order));
      element.classList.add("mm-pending");
      pending.add(element);
    };

    // Headings: word by word.
    const headings = Array.from(document.querySelectorAll<HTMLElement>(headingSelector)).filter(h => usable(h) && below(h));
    headings.forEach(h => { splitWords(h); hide(h, "words"); });

    // Product demos: blur into focus.
    Array.from(document.querySelectorAll<HTMLElement>(widgetSelector))
      .filter(w => usable(w) && below(w) && !w.parentElement?.closest(widgetSelector))
      .forEach(w => hide(w, "focus"));

    // Everything else: fade, with lists revealing item by item.
    Array.from(document.querySelectorAll<HTMLElement>(blockSelector)).forEach(block => {
      if (!usable(block) || !below(block) || pending.has(block) || block.closest(".mm-pending") || block.matches(headingSelector)) return;
      if (block.querySelector(".mm-pending")) return;
      if (block.matches(listLike) && block.children.length > 1) {
        Array.from(block.children).forEach((child, i) => {
          if (child instanceof HTMLElement && usable(child)) hide(child, "fade", i);
        });
        return;
      }
      hide(block, "fade");
    });

    // Numbers.
    const counters = [
      ...Array.from(document.querySelectorAll<HTMLElement>(".bw-pricing-plan")),
      ...Array.from(document.querySelectorAll<HTMLElement>("main p")).flatMap(wrapInlineNumbers),
    ];

    const reveal = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.classList.add("mm-in");
        reveal.unobserve(target);
      }
    }, { rootMargin: "0px 0px -10% 0px" });
    const headingReveal = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.classList.add("mm-in");
        headingReveal.unobserve(target);
      }
    }, { rootMargin: "0px 0px -15% 0px" });
    const numbers = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        if (target.classList.contains("bw-pricing-plan")) {
          target.classList.add("mm-drawn");
          const price = target.querySelector<HTMLElement>(".bw-pricing-price strong");
          if (price && /^\$\d+$/.test(price.textContent ?? "")) countUp(price);
        } else countUp(target as HTMLElement);
        numbers.unobserve(target);
      }
    }, { rootMargin: "0px 0px -20% 0px" });

    pending.forEach(element => (element.dataset.mm === "words" ? headingReveal : reveal).observe(element));
    counters.forEach(element => numbers.observe(element));

    return () => {
      reveal.disconnect();
      headingReveal.disconnect();
      numbers.disconnect();
      pending.forEach(element => element.classList.add("mm-in"));
    };
  }, [path]);

  return null;
}
