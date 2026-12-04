"use client";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { publicPaths } from "../lib/site";

const publicLinks = [
  { label: "How it works", href: "/how-it-works" },
  { label: "Healthcare", href: "/industries/healthcare" },
  { label: "Trades", href: "/industries/trades" },
] as const;

export default function Header() {
  const path = usePathname();
  const reducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuReady, setMenuReady] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => { setMenuReady(true); }, []);
  useEffect(() => { setMenuOpen(false); }, [path]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") {
      setMenuOpen(false);
      menuToggle.current?.focus();
    } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  useEffect(() => {
    if (path.startsWith("/p/") || path.startsWith("/r/") || path === "/admin" || path.startsWith("/staff")) return;
    let wasScrolled: boolean | undefined;
    const update = () => {
      const next = window.scrollY > 28;
      if (next === wasScrolled) return;
      wasScrolled = next;
      setScrolled(next);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [path]);
  if (path.startsWith("/p/") || path.startsWith("/r/")) return null;
  const staff = path === "/staff" || path.startsWith("/staff/");
  const admin = path === "/admin";
  async function logout() {
    await fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    window.localStorage.removeItem("bridgeway.workspace");
    window.location.assign("/sign-in");
  }
  const internal = staff || admin;
  const navLinks = <>{publicLinks.map(({ label, href }) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined} onClick={() => setMenuOpen(false)}>{label}</Link>
  ))}<details
    className="about-menu"
    key={path}
    onMouseEnter={event => {
      if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) event.currentTarget.open = true;
    }}
    onMouseLeave={event => {
      if (window.matchMedia("(hover: hover) and (pointer: fine)").matches
        && !event.currentTarget.contains(document.activeElement)) {
        event.currentTarget.open = false;
      }
    }}
    onBlur={event => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
        event.currentTarget.open = false;
      }
    }}
    onKeyDown={event => {
      if (event.key === "Escape" && event.currentTarget.open) {
        event.stopPropagation();
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }
    }}
  >
    <summary onClick={event => {
      if (event.detail > 0 && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        event.preventDefault();
      }
    }}>About</summary>
    <div>{[["FAQ", "/faq"], ["Blog", "/blog"], ["Our Story", "/our-story"]].map(([label, href]) => (
      <Link key={href} href={href} onClick={event => {
        event.currentTarget.closest("details")?.removeAttribute("open");
        setMenuOpen(false);
      }}>{label}</Link>
    ))}</div>
  </details></>;

  const walkthrough = publicPaths.includes(path) ? "#walkthrough" : "/contact#walkthrough";

  return <header className={internal ? "site-header" : `site-header public-header${path === "/" ? " home-header" : ""}`}
    data-glass={internal ? undefined : "public"} data-scrolled={!internal && scrolled ? "" : undefined}>
    <div className="header-inner">
    <Link className="brand" href="/" aria-label="BridgeWayRefer home">
      <img className="brand-logo" src="/brand-logo.png" alt="BridgeWayRefer" width={128} height={44} />
    </Link>
    {staff || admin ? <div className="staff-header-actions"><span className="portal-label">{admin ? "PLATFORM ADMIN" : "STAFF WORKSPACE"}</span><button className="header-signout" onClick={logout}>Sign out</button></div> : <>
      <nav className="public-nav" aria-label="Main navigation">{navLinks}</nav>
      <div className="public-header-actions">
        <Link className="public-nav-signin" href="/sign-in" aria-current={path === "/sign-in" ? "page" : undefined}>Sign in</Link>
        <Link className="public-nav-cta" href={walkthrough}>Request a walkthrough</Link>
        <button ref={menuToggle} type="button" className="menu-toggle" disabled={!menuReady} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuOpen(open => !open)}><span aria-hidden="true">{menuOpen ? "✕" : "☰"}</span></button>
      </div>
    </>}
  </div>
  {!internal && <motion.nav data-glass="sheet" className="mobile-menu" id="mobile-menu" aria-label="Mobile navigation"
    aria-hidden={!menuOpen} inert={!menuOpen} initial={false}
    animate={{ y: menuOpen || reducedMotion ? 0 : -12, opacity: menuOpen ? 1 : 0 }}
    transition={reducedMotion ? { duration: 0 } : { type: "spring", visualDuration: 0.3, bounce: 0 }}>
    {navLinks}
    <Link href="/sign-in" onClick={() => setMenuOpen(false)}>Sign in</Link>
    <Link className="mobile-walkthrough" href={walkthrough} onClick={() => setMenuOpen(false)}>Request a walkthrough</Link>
  </motion.nav>}
  </header>;
}
