"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { publicPaths } from "../lib/site";
import DemoLink from "./DemoLink";

const publicLinks = [
  { label: "Healthcare", href: "/industries/healthcare" },
  { label: "Trades", href: "/industries/trades" },
  { label: "Pricing", href: "/pricing" },
] as const;

export default function Header() {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuReady, setMenuReady] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [tucked, setTucked] = useState(false);
  const [pastHero, setPastHero] = useState(false);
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
    let lastY = window.scrollY;
    // A new page always starts with the bar showing, even if it was tucked on the last one.
    let wasTucked = false;
    setTucked(false);
    const update = () => {
      const y = window.scrollY;
      const next = y > 28;
      if (next !== wasScrolled) { wasScrolled = next; setScrolled(next); }
      // Like Maven: the bar slides away while reading down the page and returns as soon as you scroll up.
      const delta = y - lastY;
      if (Math.abs(delta) < 6) return;
      lastY = y;
      const tuck = delta > 0 && y > 160 && !document.querySelector(".public-header [data-open]");
      if (tuck !== wasTucked) { wasTucked = tuck; setTucked(tuck); }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [path]);
  // The header button is an outline while the hero's own button is on screen, and filled once it has gone.
  useEffect(() => {
    setPastHero(false);
    const action = document.querySelector(".mm-hero :is(.editorial-button, .public-nav-cta)");
    if (!action || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(([entry]) => setPastHero(!entry.isIntersecting));
    observer.observe(action);
    return () => observer.disconnect();
  }, [path]);
  if (path.startsWith("/p/") || path.startsWith("/r/") || path === "/demo" || path === "/sales") return null;
  const staff = path === "/staff" || path.startsWith("/staff/");
  const admin = path === "/admin";
  async function logout() {
    await fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    window.localStorage.removeItem("bridgeway.workspace");
    window.location.assign("/sign-in");
  }
  const internal = staff || admin;
  const navLinks = <><NavMenu label="How it works" links={howItWorksLinks} onNavigate={() => setMenuOpen(false)} />{publicLinks.map(({ label, href }) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined} onClick={() => setMenuOpen(false)}>{label}</Link>
  ))}<NavMenu label="About" links={aboutLinks} onNavigate={() => setMenuOpen(false)} /></>;

  const walkthrough = publicPaths.includes(path) ? "#walkthrough" : "/contact#walkthrough";

  return <header className={internal ? "site-header" : `site-header public-header${path === "/" ? " home-header" : ""}`}
    data-glass={internal ? undefined : "public"} data-scrolled={!internal && scrolled ? "" : undefined}
    data-past-hero={!internal && pastHero ? "" : undefined}
    data-tucked={!internal && tucked && !menuOpen ? "" : undefined}>
    <div className="header-inner">
    <Link className="brand" href="/" aria-label="BridgeWay Refer home">
      <img className="brand-logo" src="/brand-logo.png" alt="BridgeWay Refer" width={128} height={44} />
    </Link>
    {staff || admin ? <div className="staff-header-actions"><span className="portal-label">{admin ? "PLATFORM ADMIN" : "STAFF WORKSPACE"}</span><button className="header-signout" onClick={logout}>Sign out</button></div> : <>
      <nav className="public-nav" aria-label="Main navigation">{navLinks}</nav>
      <div className="public-header-actions">
        <DemoLink className="public-nav-signin public-nav-demo" placement="header" />
        <Link className="public-nav-signin" href="/sign-in" aria-current={path === "/sign-in" ? "page" : undefined}>Sign in</Link>
        <Link className="public-nav-cta" href={walkthrough}>Request a walkthrough</Link>
        <button ref={menuToggle} type="button" className="menu-toggle" disabled={!menuReady} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuOpen(open => !open)}><span aria-hidden="true">{menuOpen ? "✕" : "☰"}</span></button>
      </div>
    </>}
  </div>
  {!internal && <nav data-glass="sheet" className="mobile-menu" id="mobile-menu" aria-label="Mobile navigation"
    aria-hidden={!menuOpen} inert={!menuOpen}>
    {navLinks}
    <DemoLink placement="mobile_menu" onClick={() => setMenuOpen(false)} />
    <Link href="/sign-in" onClick={() => setMenuOpen(false)}>Sign in</Link>
    <Link className="mobile-walkthrough" href={walkthrough} onClick={() => setMenuOpen(false)}>Request a walkthrough</Link>
  </nav>}
  </header>;
}

const aboutLinks = [["Blog", "/blog"], ["Our Story", "/our-story"]] as const;
const howItWorksLinks = [["Overview", "/how-it-works"], ["Dashboard", "/how-it-works/dashboard"], ["NFC cards", "/how-it-works/nfc-cards"]] as const;
const finePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * Header dropdown (How it works, About). A real button opens and closes it on every device; a mouse
 * can also open it by hovering. Safari does not focus a link when it is
 * tapped or clicked, so focus leaving the menu while a pointer is pressed
 * inside it is not treated as leaving: otherwise the menu closed before the
 * tap reached the link.
 */
function NavMenu({ label, links, onNavigate }: { label: string; links: readonly (readonly [string, string])[]; onNavigate: () => void }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const openedByHover = useRef(false);
  const pressedInside = useRef(false);
  const closeTimer = useRef(0);
  const panelId = useId();
  // Mirrors open for handlers that run before React has rendered the latest change.
  const openRef = useRef(false);
  useEffect(() => { openRef.current = open; if (!open) openedByHover.current = false; }, [open]);

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  return <div className="about-menu" ref={root} data-open={open ? "" : undefined}
    onPointerEnter={event => {
      if (event.pointerType !== "mouse" || !finePointer()) return;
      window.clearTimeout(closeTimer.current);
      if (!openRef.current) { openedByHover.current = true; openRef.current = true; setOpen(true); }
    }}
    onPointerLeave={event => {
      if (event.pointerType !== "mouse" || !finePointer()) return;
      if (root.current?.contains(document.activeElement)) return;
      closeTimer.current = window.setTimeout(() => setOpen(false), 160);
    }}
    onPointerDown={() => { pressedInside.current = true; }}
    onPointerUp={() => { window.setTimeout(() => { pressedInside.current = false; }, 0); }}
    onPointerCancel={() => { pressedInside.current = false; }}
    onBlur={event => {
      if (pressedInside.current) return;
      if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
      setOpen(false);
    }}
    onKeyDown={event => {
      if (event.key === "Escape" && open) {
        event.stopPropagation();
        setOpen(false);
        toggle.current?.focus();
      }
    }}>
    <button ref={toggle} type="button" className="about-menu-toggle" aria-expanded={open} aria-controls={panelId}
      onClick={() => {
        window.clearTimeout(closeTimer.current);
        // A hover already opened it (its render may still be pending): the click pins it open rather than closing it.
        const hovered = openedByHover.current;
        openedByHover.current = false;
        const next = hovered ? true : !openRef.current;
        openRef.current = next;
        setOpen(next);
      }}>{label}</button>
    <div className="about-menu-panel" id={panelId} hidden={!open}>
      {links.map(([text, href]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
        onClick={() => { setOpen(false); onNavigate(); }}>{text}</Link>)}
    </div>
  </div>;
}
