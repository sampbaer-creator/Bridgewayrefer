"use client";
import { AnimatePresence, motion, MotionConfig, useReducedMotion, type Variants } from "motion/react";
import {
  ArrowUpRight, Bell, Building2, CalendarClock, Download, House, Inbox, MessageSquare, Phone, Plus, Search, Settings,
  Share2, Star, TrendingUp, UserRound, Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";

/**
 * Draft only: a glass take on the staff dashboard, built from the reference
 * video's principles with BridgeWay's palette, DM Sans and the bridge photo.
 * All data below is made up for the preview; nothing here calls the API.
 *
 * Principles carried over:
 * - The photo stays visible: panels are tinted, blurred glass with a bright top rim.
 * - One calm motion language: sections cross-fade through a soft blur, cards
 *   arrive in a short stagger, hover lifts a card a few pixels.
 * - Navigation never jumps: the active pill and rail marker slide between items.
 * - Reduced motion and reduced transparency get the same layout without effects.
 * - Blur-in transitions end on filter: none, because a filter on an ancestor
 *   stops backdrop-filter from frosting the photo behind the glass.
 */

type Section = "overview" | "inbox" | "offices";

const sections: { id: Section; label: string; icon: typeof House }[] = [
  { id: "overview", label: "Overview", icon: House },
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "offices", label: "Offices", icon: Building2 },
];

const ease = [0.22, 1, 0.36, 1] as const;

const page: Variants = {
  hidden: { opacity: 0, filter: "blur(14px)", scale: 0.985 },
  shown: { opacity: 1, filter: "blur(0px)", scale: 1, transitionEnd: { filter: "none" }, transition: { duration: 0.45, ease, staggerChildren: 0.05, delayChildren: 0.04 } },
  gone: { opacity: 0, filter: "blur(14px)", scale: 0.985, transition: { duration: 0.22, ease } },
};
const rise: Variants = {
  hidden: { opacity: 0, y: 14, filter: "blur(8px)" },
  shown: { opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" }, transition: { duration: 0.5, ease } },
};

function Glass({ children, className = "", lift = false, as = "section" }: { children: ReactNode; className?: string; lift?: boolean; as?: "section" | "article" | "li" }) {
  const Tag = as === "article" ? motion.article : as === "li" ? motion.li : motion.section;
  return <Tag variants={rise} className={`gd-glass ${className}`}
    whileHover={lift ? { y: -3, transition: { type: "spring", stiffness: 320, damping: 24 } } : undefined}>{children}</Tag>;
}

function Sparkline({ points, tone }: { points: number[]; tone: string }) {
  const max = Math.max(...points), min = Math.min(...points);
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${(i / (points.length - 1)) * 100},${28 - ((p - min) / (max - min || 1)) * 24}`).join(" ");
  return <svg className="gd-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
    <motion.path d={d} fill="none" stroke={tone} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke"
      initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease, delay: 0.25 }} />
  </svg>;
}

const kpis = [
  { label: "New referrals", value: "38", change: "+12%", up: true, icon: Users, tone: "#9cc3d3", points: [8, 11, 9, 14, 13, 17, 21] },
  { label: "Booked", value: "24", change: "+8%", up: true, icon: CalendarClock, tone: "#8fd3a8", points: [5, 6, 9, 8, 11, 12, 14] },
  { label: "Response time", value: "42m", change: "−9m", up: true, icon: MessageSquare, tone: "#c9b6f0", points: [70, 64, 66, 58, 51, 47, 42] },
  { label: "Top office", value: "Lakeview", change: "11 sent", up: true, icon: Star, tone: "#f0c98f", points: [2, 4, 3, 6, 7, 9, 11] },
];
const weeks = [12, 18, 15, 22, 19, 27, 38, 31];
const followUps = [
  { time: "9:30", name: "Maya Ortiz", note: "Consult call · from Lakeview Family Dental" },
  { time: "11:00", name: "James Chen", note: "Estimate visit · from Ridge Plumbing" },
  { time: "2:15", name: "Priya Shah", note: "Check-in · from Harbor Ortho" },
];
const conversations = [
  { initials: "MO", name: "Maya Ortiz", office: "Lakeview Family Dental", preview: "Thanks! Tuesday morning works for me.", time: "10:42", unread: 2, hue: "#5a7581" },
  { initials: "JC", name: "James Chen", office: "Ridge Plumbing", preview: "Can someone look at the water heater?", time: "09:18", unread: 1, hue: "#34638e" },
  { initials: "PS", name: "Priya Shah", office: "Harbor Ortho", preview: "I got the card from Dr. Lee.", time: "Yesterday", unread: 0, hue: "#7b6aa8" },
  { initials: "DR", name: "Daniel Reyes", office: "Summit Physio", preview: "Is the first visit covered?", time: "Mon", unread: 0, hue: "#5f8f6e" },
];
const offices = [
  { name: "Lakeview Family Dental", kind: "Healthcare", sent: 11, booked: 8, tone: "#4f7fb5" },
  { name: "Ridge Plumbing", kind: "Trades", sent: 7, booked: 5, tone: "#b08a4f" },
  { name: "Harbor Ortho", kind: "Healthcare", sent: 6, booked: 5, tone: "#7b6aa8" },
  { name: "Summit Physio", kind: "Healthcare", sent: 5, booked: 3, tone: "#4f8f6a" },
  { name: "Cedar Electric", kind: "Trades", sent: 4, booked: 2, tone: "#a85f5f" },
  { name: "Northside Pediatrics", kind: "Healthcare", sent: 3, booked: 3, tone: "#4f8ea0" },
];

function Overview() {
  const [range, setRange] = useState<"Week" | "Month" | "Year">("Week");
  const peak = Math.max(...weeks);
  return <>
    <motion.header variants={rise} className="gd-head">
      <div><h1>Good evening, Sam</h1><p>Here’s how referrals are moving this week.</p></div>
      <div className="gd-head-actions">
        <div className="gd-segment" role="group" aria-label="Range">
          {(["Week", "Month", "Year"] as const).map(r => <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
            {range === r && <motion.span layoutId="gd-range" className="gd-segment-thumb" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span>{r}</span></button>)}
        </div>
        <button type="button" className="gd-chip"><Download size={15} aria-hidden="true" />Export</button>
      </div>
    </motion.header>
    <div className="gd-kpis">
      {kpis.map(k => <Glass key={k.label} as="article" lift className="gd-kpi">
        <div className="gd-kpi-top"><span className="gd-kpi-icon" style={{ color: k.tone }}><k.icon size={16} aria-hidden="true" /></span><ArrowUpRight size={15} aria-hidden="true" className="gd-dim" /></div>
        <p className="gd-kpi-label">{k.label}</p>
        <div className="gd-kpi-row"><div><strong>{k.value}</strong><span className="gd-delta">{k.change}</span></div><Sparkline points={k.points} tone={k.tone} /></div>
      </Glass>)}
    </div>
    <div className="gd-split">
      <Glass className="gd-chart">
        <div className="gd-card-head"><div><h2>Referrals by week</h2><p>Last 8 weeks</p></div><span className="gd-pill-good"><TrendingUp size={13} aria-hidden="true" />+23% vs last month</span></div>
        <div className="gd-bars" role="img" aria-label={`Referrals by week: ${weeks.join(", ")}. This week ${weeks[weeks.length - 2]}.`}>
          {weeks.map((w, i) => <div key={i} className="gd-bar-slot">
            <motion.span className={i === weeks.length - 2 ? "gd-bar is-peak" : "gd-bar"} initial={{ height: 0 }} animate={{ height: `${(w / peak) * 100}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 18, delay: 0.15 + i * 0.05 }} />
            <small>W{i + 1}</small>
          </div>)}
        </div>
      </Glass>
      <Glass className="gd-today">
        <div className="gd-card-head"><div><h2>Today</h2><p>Follow-ups due</p></div><button type="button" className="gd-icon-btn" aria-label="Add follow-up"><Plus size={15} /></button></div>
        <ul>{followUps.map(f => <li key={f.name}><time>{f.time}</time><div><strong>{f.name}</strong><span>{f.note}</span></div></li>)}</ul>
      </Glass>
    </div>
  </>;
}

function InboxSection() {
  const [active, setActive] = useState(0);
  const person = conversations[active];
  return <>
    <motion.header variants={rise} className="gd-head"><div><h1>Inbox</h1><p>Replies from referred customers</p></div>
      <button type="button" className="gd-chip"><Plus size={15} aria-hidden="true" />New message</button></motion.header>
    <div className="gd-inbox">
      <Glass className="gd-threads">
        <label className="gd-search"><Search size={15} aria-hidden="true" /><input placeholder="Search…" aria-label="Search conversations" /></label>
        <ul>{conversations.map((c, i) => <li key={c.name}><button type="button" aria-current={i === active || undefined} onClick={() => setActive(i)}>
          {i === active && <motion.span layoutId="gd-thread" className="gd-thread-active" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
          <span className="gd-avatar" style={{ background: c.hue }}>{c.initials}</span>
          <span className="gd-thread-text"><strong>{c.name}</strong><small>{c.preview}</small></span>
          <span className="gd-thread-meta"><small>{c.time}</small>{c.unread > 0 && <b>{c.unread}</b>}</span>
        </button></li>)}</ul>
      </Glass>
      <Glass className="gd-chat">
        <div className="gd-card-head"><div className="gd-chat-who"><span className="gd-avatar" style={{ background: person.hue }}>{person.initials}</span><div><h2>{person.name}</h2><p>From {person.office}</p></div></div>
          <div className="gd-row"><button type="button" className="gd-icon-btn" aria-label="Call"><Phone size={15} /></button><button type="button" className="gd-icon-btn" aria-label="Share"><Share2 size={15} /></button></div></div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={active} className="gd-messages" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25, ease }}>
            <p className="gd-msg">Hi! {person.office} gave me your card. {person.preview}</p>
            <p className="gd-msg is-mine">Thanks for reaching out, {person.name.split(" ")[0]}. We can book you this week. Does Tuesday at 9:30 work?</p>
            <p className="gd-msg">{person.preview}</p>
          </motion.div>
        </AnimatePresence>
        <div className="gd-compose"><input aria-label="Reply" placeholder={`Reply to ${person.name.split(" ")[0]}…`} /><button type="button" className="gd-send">Send</button></div>
      </Glass>
    </div>
  </>;
}

function Offices() {
  const [filter, setFilter] = useState<"All" | "Healthcare" | "Trades">("All");
  const shown = offices.filter(o => filter === "All" || o.kind === filter);
  return <>
    <motion.header variants={rise} className="gd-head"><div><h1>Referring offices</h1><p>Who sends you customers, and how many book</p></div>
      <div className="gd-head-actions">
        <div className="gd-segment" role="group" aria-label="Filter offices">
          {(["All", "Healthcare", "Trades"] as const).map(f => <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {filter === f && <motion.span layoutId="gd-filter" className="gd-segment-thumb" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}<span>{f}</span></button>)}
        </div>
        <button type="button" className="gd-chip gd-chip-primary"><Plus size={15} aria-hidden="true" />Add office</button>
      </div>
    </motion.header>
    <motion.ul className="gd-offices" layout>
      <AnimatePresence initial={false}>
        {shown.map(o => <motion.li key={o.name} layout variants={rise} initial="hidden" animate="shown" exit={{ opacity: 0, scale: 0.96, filter: "blur(6px)" }}
          className="gd-glass gd-office" whileHover={{ y: -4, transition: { type: "spring", stiffness: 320, damping: 24 } }}>
          <div className="gd-office-swatch" style={{ background: `linear-gradient(160deg, ${o.tone}, ${o.tone}99)` }}><Building2 size={18} aria-hidden="true" /><span>{o.kind}</span></div>
          <h2>{o.name}</h2>
          <p>{o.sent} referrals · {o.booked} booked</p>
          <div className="gd-meter" aria-label={`${Math.round((o.booked / o.sent) * 100)}% booked`}><motion.span initial={{ width: 0 }} animate={{ width: `${(o.booked / o.sent) * 100}%` }} transition={{ duration: 0.8, ease, delay: 0.2 }} /></div>
        </motion.li>)}
      </AnimatePresence>
    </motion.ul>
  </>;
}

export default function GlassDashboardDraft() {
  const [section, setSection] = useState<Section>("overview");
  const reduced = useReducedMotion();
  return <MotionConfig reducedMotion="user">
    <div className="glass-draft" data-reduced={reduced || undefined}>
      <div className="gd-photo" aria-hidden="true" />
      <header className="gd-topbar">
        <a className="gd-brand" href="/" aria-label="BridgeWayRefer home"><img src="/brand-logo.png" alt="" width={1508} height={518} /></a>
        <nav className="gd-pills" aria-label="Dashboard sections">
          {sections.map(s => <button key={s.id} type="button" aria-current={section === s.id ? "page" : undefined} onClick={() => setSection(s.id)}>
            {section === s.id && <motion.span layoutId="gd-pill" className="gd-pill-active" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
            <s.icon size={15} aria-hidden="true" /><span>{s.label}</span></button>)}
          <button type="button" disabled title="Not part of the draft"><Settings size={15} aria-hidden="true" /><span>Settings</span></button>
        </nav>
        <div className="gd-top-actions">
          <button type="button" className="gd-icon-btn" aria-label="Search"><Search size={16} /></button>
          <button type="button" className="gd-icon-btn gd-has-dot" aria-label="Notifications, 3 new"><Bell size={16} /></button>
          <span className="gd-me" aria-label="Signed in as Sam"><UserRound size={16} aria-hidden="true" /></span>
        </div>
      </header>
      <nav className="gd-rail" aria-label="Quick sections">
        {sections.map(s => <button key={s.id} type="button" aria-label={s.label} aria-current={section === s.id ? "page" : undefined} onClick={() => setSection(s.id)}>
          {section === s.id && <motion.span layoutId="gd-rail" className="gd-rail-active" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
          <s.icon size={17} aria-hidden="true" /><span className="gd-tip" role="tooltip">{s.label}</span></button>)}
      </nav>
      <main className="gd-main" id="main-content">
        <p className="gd-draft-badge">Draft preview · sample data</p>
        <AnimatePresence mode="wait">
          <motion.div key={section} className="gd-page" variants={page} initial="hidden" animate="shown" exit="gone">
            {section === "overview" ? <Overview /> : section === "inbox" ? <InboxSection /> : <Offices />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  </MotionConfig>;
}
