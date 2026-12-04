"use client";
import { usePathname } from "../lib/location";
import { useEffect, useRef, useState } from "react";

const industries = [
  { label: "Dental and orthodontics", href: "/industries/dental", photo: "/photos/healthcare.jpg" },
  { label: "Healthcare", href: "/industries/healthcare", photo: "/photos/office.jpg" },
  { label: "Trades", href: "/industries/trades", photo: "/photos/trades.jpg" },
] as const;
const about = [["FAQ", "/faq"], ["Blog", "/blog"], ["Our Story", "/our-story"]] as const;

function dismissDisclosure(event: React.KeyboardEvent<HTMLDetailsElement>) {
  if (event.key !== "Escape" || !event.currentTarget.open) return;
  event.stopPropagation();
  event.currentTarget.open = false;
  event.currentTarget.querySelector("summary")?.focus();
}

function hoverDisclosure(surface: "desktop" | "mobile") {
  if (surface !== "desktop") return {};
  return {
    onPointerEnter(event: React.PointerEvent<HTMLDetailsElement>) {
      if (event.pointerType === "mouse") event.currentTarget.open = true;
    },
    onPointerLeave(event: React.PointerEvent<HTMLDetailsElement>) {
      const focused = document.activeElement;
      if (event.pointerType === "mouse" && !event.currentTarget.querySelector(".public-menu-panel")?.contains(focused)) {
        event.currentTarget.open = false;
      }
    },
  };
}

export default function Header() {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuReady, setMenuReady] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (header.current?.contains(event.target as Node)) return;
      header.current?.querySelectorAll("details[open]").forEach(detail => detail.removeAttribute("open"));
      setMenuOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);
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
  if (path.startsWith("/p/") || path.startsWith("/r/")) return null;
  const staff = path.startsWith("/staff");
  const admin = path === "/admin";
  async function logout() {
    await fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    window.localStorage.removeItem("bridgeway.workspace");
    window.location.assign("/sign-in");
  }
  const internal = staff || admin;
  const navLinks = (surface: "desktop" | "mobile") => <>
    <a href="/how-it-works" aria-current={path === "/how-it-works" ? "page" : undefined}>How it works</a>
    <details className="public-disclosure industries-menu" name={surface + "-navigation"} onKeyDown={dismissDisclosure} {...hoverDisclosure(surface)}>
      <summary>Industries</summary>
      <div className="public-menu-panel industry-menu-panel"><a className="industry-overview-link" href="/industries">All industries</a>{industries.map(({ label, href, photo }) =>
        <a key={href} href={href} aria-current={path === href ? "page" : undefined}>
          <img src={photo} alt="" width={152} height={96} loading="lazy" /><span>{label}</span>
        </a>
      )}</div>
    </details>
    <details className="public-disclosure about-menu" name={surface + "-navigation"} onKeyDown={dismissDisclosure} {...hoverDisclosure(surface)}>
      <summary>About</summary>
      <div className="public-menu-panel">{about.map(([label, href]) => <a key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</a>)}</div>
    </details>
  </>;

  return <header ref={header} className={internal ? "site-header portal-header" : `site-header public-header${path === "/" ? " cinematic-header" : ""}`}><div className="header-inner">
    <a className="brand" href="/" aria-label="BridgeWayRefer home">
      <img className="brand-logo" src={path === "/" ? "/brand-mark-white.png" : "/brand-logo.png"} alt="BridgeWayRefer" width={128} height={44} />
      {path === "/" && <span aria-hidden="true">BridgeWay</span>}
    </a>
    {staff || admin ? <div className="staff-header-actions"><span className="portal-label">{admin ? "PLATFORM ADMIN" : "STAFF WORKSPACE"}</span><button className="header-signout" onClick={logout}>Sign out</button></div> : <>
      <nav className="public-nav" aria-label="Main navigation">{navLinks("desktop")}</nav>
      <div className="public-header-actions">
        <a className="public-nav-signin" href="/sign-in" aria-current={path === "/sign-in" ? "page" : undefined}>Sign in</a>
        {path !== "/" && <a className="public-nav-cta" href={["/signup", "/sign-in"].includes(path) ? "/contact#walkthrough" : "#walkthrough"}>Request a walkthrough</a>}
        <button ref={menuToggle} type="button" className="menu-toggle" disabled={!menuReady} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuOpen(open => !open)}><span aria-hidden="true">{menuOpen ? "✕" : "☰"}</span></button>
      </div>
    </>}
  </div>
  {!internal && <nav className="mobile-menu" id="mobile-menu" aria-label="Mobile navigation" hidden={!menuOpen}>
    {navLinks("mobile")}
    <a href="/sign-in" onClick={() => setMenuOpen(false)}>Sign in</a>
  </nav>}
  </header>;
}
