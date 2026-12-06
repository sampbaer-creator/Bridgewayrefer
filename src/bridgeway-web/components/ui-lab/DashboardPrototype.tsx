"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
} from "motion/react";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Copy,
  ExternalLink,
  FileText,
  Filter,
  HeartHandshake,
  LayoutDashboard,
  LifeBuoy,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ComponentMarker, useLabControls } from "./PrototypeShell";
import { DashboardCount } from "../DashboardMotion";
import { useReducedMotionPreference } from "../MotionProvider";
import { motionPreset, motionTiming } from "../../lib/motion";
import styles from "./DashboardPrototype.module.css";

type ReferralStatus = "New" | "In progress" | "Completed";
type Referral = {
  id: string;
  name: string;
  initials: string;
  partner: string;
  service: string;
  status: ReferralStatus;
  received: string;
  tone: string;
};
type Section = "Overview" | "Referrals" | "Partners" | "Follow-up";
type Period = "7 days" | "30 days" | "90 days";

const initialReferrals: Referral[] = [
  { id: "BW-1048", name: "Avery Chen", initials: "AC", partner: "Cedar Grove Clinic", service: "Care coordination", status: "New", received: "12 min ago", tone: "mint" },
  { id: "BW-1047", name: "Jordan Ellis", initials: "JE", partner: "Northside Community", service: "Housing support", status: "In progress", received: "48 min ago", tone: "blue" },
  { id: "BW-1046", name: "Morgan Price", initials: "MP", partner: "Harbor Family Center", service: "Family services", status: "New", received: "2 hr ago", tone: "peach" },
  { id: "BW-1045", name: "Riley Thompson", initials: "RT", partner: "Cedar Grove Clinic", service: "Behavioral health", status: "Completed", received: "Yesterday", tone: "lavender" },
  { id: "BW-1044", name: "Casey Nguyen", initials: "CN", partner: "Westline Health", service: "Care coordination", status: "In progress", received: "Yesterday", tone: "gold" },
];

const navigation: { name: Section; icon: typeof LayoutDashboard; badge?: string }[] = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Referrals", icon: HeartHandshake, badge: "12" },
  { name: "Partners", icon: Building2 },
  { name: "Follow-up", icon: Clock3, badge: "4" },
];

const seriesByPeriod: Record<Period, { labels: string[]; referrals: number[]; completed: number[] }> = {
  "7 days": {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    referrals: [11, 16, 13, 21, 17, 26, 22],
    completed: [5, 8, 6, 12, 9, 15, 13],
  },
  "30 days": {
    labels: ["Apr 15", "Apr 20", "Apr 25", "Apr 30", "May 5", "May 10", "May 15"],
    referrals: [32, 46, 39, 61, 52, 73, 68],
    completed: [18, 27, 21, 35, 29, 43, 40],
  },
  "90 days": {
    labels: ["Mar 1", "Mar 15", "Mar 30", "Apr 14", "Apr 29", "May 14", "May 28"],
    referrals: [48, 62, 56, 83, 75, 96, 89],
    completed: [24, 34, 30, 48, 43, 59, 54],
  },
};

const partnerRanks = [
  { name: "Cedar Grove Clinic", count: 42, color: "var(--lab-green)" },
  { name: "Northside Community", count: 31, color: "var(--lab-blue)" },
  { name: "Harbor Family Center", count: 26, color: "var(--lab-gold)" },
  { name: "Westline Health", count: 18, color: "var(--lab-lilac)" },
];

function TooltipInfo({ label, children }: { label: string; children: string }) {
  const [open, setOpen] = useState(false);
  const tooltipId = `tip-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <span className={styles.tooltipAnchor} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className={styles.helpButton}
        aria-label={label}
        aria-describedby={open ? tooltipId : undefined}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((visible) => !visible)}
      >
        <CircleHelp size={15} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            id={tooltipId}
            className={styles.tooltipBubble}
            role="tooltip"
            initial={{ opacity: 0, y: 5, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.15 }}
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

function Trend({ value, negative = false }: { value: string; negative?: boolean }) {
  return (
    <span className={`${styles.trend} ${negative ? styles.trendDown : ""}`}>
      {negative ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}
      {value}
    </span>
  );
}

export default function DashboardPrototype({ glass = false }: { glass?: boolean }) {
  const { replayKey } = useLabControls();
  const reducedMotion = useReducedMotionPreference();
  const [activeSection, setActiveSection] = useState<Section>("Overview");
  const [period, setPeriod] = useState<Period>("30 days");
  const [chartMetric, setChartMetric] = useState<"Referrals" | "Completed">("Referrals");
  const [referrals, setReferrals] = useState(initialReferrals);
  const [statusFilter, setStatusFilter] = useState<"All" | ReferralStatus>("All");
  const [search, setSearch] = useState("");
  const [selectedReferral, setSelectedReferral] = useState<Referral | null>(null);
  const [pendingChange, setPendingChange] = useState<{ referral: Referral; nextStatus: ReferralStatus } | null>(null);
  const [notice, setNotice] = useState("");
  const [chartIndex, setChartIndex] = useState<number | null>(null);
  const [remindersOn, setRemindersOn] = useState(true);
  const [partnerNamesOn, setPartnerNamesOn] = useState(true);
  const [highlightFollowUps, setHighlightFollowUps] = useState(false);
  const [step, setStep] = useState(0);
  const [copied, setCopied] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const referralSearchRef = useRef<HTMLInputElement>(null);
  const popoverCloseRef = useRef<HTMLButtonElement>(null);
  const dialogCancelRef = useRef<HTMLButtonElement>(null);

  const chartData = seriesByPeriod[period];
  const currentSeries = chartMetric === "Referrals" ? chartData.referrals : chartData.completed;
  const filteredReferrals = useMemo(
    () =>
      referrals.filter((referral) => {
        const matchesStatus = statusFilter === "All" || referral.status === statusFilter;
        const query = search.trim().toLowerCase();
        const matchesQuery =
          !query ||
          referral.name.toLowerCase().includes(query) ||
          referral.partner.toLowerCase().includes(query) ||
          referral.id.toLowerCase().includes(query);
        const followUpOnly = activeSection !== "Follow-up" || referral.status !== "Completed";
        return matchesStatus && matchesQuery && followUpOnly;
      }),
    [activeSection, referrals, search, statusFilter],
  );

  const chartCoordinates = useMemo(() => {
    const left = 20;
    const width = 720;
    const top = 14;
    const height = 154;
    const max = Math.max(...currentSeries) * 1.18;
    const points = currentSeries.map((value, index) => ({
      x: left + (width * index) / (currentSeries.length - 1),
      y: top + height - (value / max) * height,
      value,
      label: chartData.labels[index],
    }));
    const line = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
    const area = `${line} L ${left + width} 180 L ${left} 180 Z`;
    return { points, line, area };
  }, [chartData.labels, currentSeries]);

  useEffect(() => {
    const closeTransientUi = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedReferral(null);
        setPendingChange(null);
        setWorkspaceOpen(false);
      }
    };
    window.addEventListener("keydown", closeTransientUi);
    return () => window.removeEventListener("keydown", closeTransientUi);
  }, []);

  useEffect(() => {
    if (selectedReferral) popoverCloseRef.current?.focus();
  }, [selectedReferral]);

  useEffect(() => {
    if (pendingChange) dialogCancelRef.current?.focus();
  }, [pendingChange]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const setSection = (section: Section) => {
    setActiveSection(section);
    setStatusFilter(section === "Follow-up" ? "All" : statusFilter);
    setSelectedReferral(null);
  };

  const addSampleReferral = () => {
    const newReferral: Referral = {
      id: `BW-${1049 + Math.max(0, referrals.length - initialReferrals.length)}`,
      name: "Taylor Jones",
      initials: "TJ",
      partner: "Maple Street Wellness",
      service: "Community support",
      status: "New",
      received: "Just now",
      tone: "mint",
    };
    setReferrals((current) => [newReferral, ...current]);
    setActiveSection("Referrals");
    setStatusFilter("All");
    setNotice("Sample referral added to this preview only.");
  };

  const nextStatus = (status: ReferralStatus): ReferralStatus => {
    if (status === "New") return "In progress";
    if (status === "In progress") return "Completed";
    return "In progress";
  };

  const confirmStatusChange = () => {
    if (!pendingChange) return;
    setReferrals((current) =>
      current.map((referral) =>
        referral.id === pendingChange.referral.id
          ? { ...referral, status: pendingChange.nextStatus }
          : referral,
      ),
    );
    setNotice(`${pendingChange.referral.name} moved to ${pendingChange.nextStatus}. Preview only.`);
    setPendingChange(null);
    setSelectedReferral(null);
  };

  const copyPreviewLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/ui-lab/dashboard`);
      setCopied(true);
      setNotice("Workspace preview link copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error("Could not copy the workspace preview link.", error);
      setNotice("Clipboard access is unavailable in this browser.");
    }
  };

  const updateChartHover = (event: ReactPointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
    setChartIndex(Math.round(ratio * (chartCoordinates.points.length - 1)));
  };

  const referralAction = (referral: Referral) => {
    const next = nextStatus(referral.status);
    setPendingChange({ referral, nextStatus: next });
  };

  const steps = [
    { title: "Invite your first partner", description: "Share a secure referral link with a trusted organization." },
    { title: "Make the first introduction", description: "Send a warm referral with the context your team needs." },
    { title: "Close the loop", description: "Keep your partner informed as the referral moves forward." },
  ];

  const renderNavigation = (mobile = false) => (
    <nav className={mobile ? styles.mobileNavigation : styles.sidebarNav} aria-label={mobile ? "Workspace sections" : "Staff workspace"}>
      {navigation.map(({ name, icon: Icon, badge }) => (
        <button
          type="button"
          key={name}
          className={`${styles.sideLink} ${activeSection === name ? styles.sideLinkActive : ""}`}
          onClick={() => setSection(name)}
          aria-current={activeSection === name ? "page" : undefined}
        >
          {activeSection === name && (
            <motion.span
              className={styles.sideActivePill}
              layoutId={mobile ? "lab-mobile-side-active" : "lab-side-active"}
              transition={{ type: "spring", stiffness: 430, damping: 34 }}
            />
          )}
          <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
          <span>{name}</span>
          {badge && <span className={styles.navBadge}>{badge}</span>}
        </button>
      ))}
    </nav>
  );

  const renderReferralActions = (referral: Referral) => (
    <div className={styles.rowActions}>
      <button
        type="button"
        className={styles.moreButton}
        aria-label={`Open ${referral.name} referral details`}
        onClick={() => setSelectedReferral(referral)}
      >
        <MoreHorizontal size={17} aria-hidden="true" />
      </button>
      <button type="button" className={styles.updateButton} onClick={() => referralAction(referral)}>
        {referral.status === "Completed" ? "Reopen" : "Update"}
      </button>
    </div>
  );

  const renderTableRows = () =>
    filteredReferrals.map((referral, index) => (
      <motion.tr
        key={referral.id}
        layout={reducedMotion ? false : "position"}
        initial={reducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: -10 }}
        transition={{ duration: 0.23, delay: Math.min(index * 0.025, 0.12) }}
      >
        <td>
          <span className={styles.referralPerson}>
            <span className={`${styles.avatar} ${styles[referral.tone]}`}>{referral.initials}</span>
            <span><strong>{referral.name}</strong><small>{referral.id}</small></span>
          </span>
        </td>
        <td>{partnerNamesOn ? referral.partner : "Partner hidden"}</td>
        <td>{referral.service}</td>
        <td><span className={`${styles.statusBadge} ${styles[`status${referral.status.replace(/\s/g, "")}`]}`}>{referral.status}</span></td>
        <td className={styles.receivedCell}>{referral.received}</td>
        <td>{renderReferralActions(referral)}</td>
      </motion.tr>
    ));

  const renderReferralCards = () =>
    filteredReferrals.map((referral, index) => (
      <motion.li
        key={referral.id}
        className={styles.mobileReferralCard}
        initial={reducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: -10 }}
        transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.12) }}
      >
        <div className={styles.mobileReferralTop}>
          <span className={styles.referralPerson}>
            <span className={`${styles.avatar} ${styles[referral.tone]}`}>{referral.initials}</span>
            <span><strong>{referral.name}</strong><small>{referral.id}</small></span>
          </span>
          <span className={`${styles.statusBadge} ${styles[`status${referral.status.replace(/\s/g, "")}`]}`}>{referral.status}</span>
        </div>
        <dl className={styles.mobileReferralInfo}>
          <div><dt>Partner</dt><dd>{partnerNamesOn ? referral.partner : "Partner hidden"}</dd></div>
          <div><dt>Referral type</dt><dd>{referral.service}</dd></div>
          <div><dt>Received</dt><dd>{referral.received}</dd></div>
        </dl>
        <div className={styles.mobileCardActions}>{renderReferralActions(referral)}</div>
      </motion.li>
    ));

  const renderReferralContent = () => (
    <section className={styles.referralPanel} data-bw-surface="operation" aria-labelledby="referrals-title">
      <div className={styles.panelHeading}>
        <div>
          <p className={styles.eyebrow}>YOUR REFERRAL PIPELINE</p>
          <h2 id="referrals-title">{activeSection === "Follow-up" ? "Follow-up queue" : "Recent referrals"}</h2>
        </div>
        <div className={styles.panelTools}>
          <label className={styles.searchBox}>
            <Search size={15} aria-hidden="true" />
            <span className={styles.srOnly}>Search referrals</span>
            <input ref={referralSearchRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search referrals" />
          </label>
          <label className={styles.filterSelect}>
            <Filter size={14} aria-hidden="true" />
            <span className={styles.srOnly}>Filter referrals by status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "All" | ReferralStatus)}>
              <option value="All">All statuses</option>
              <option value="New">New</option>
              <option value="In progress">In progress</option>
              <option value="Completed">Completed</option>
            </select>
            <ChevronDown size={13} aria-hidden="true" />
          </label>
        </div>
      </div>
      <div className={styles.tableScroller}>
        <table className={styles.referralTable}>
          <thead>
            <tr>
              <th scope="col">Person</th>
              <th scope="col">Partner</th>
              <th scope="col">Referral type</th>
              <th scope="col">Status</th>
              <th scope="col">Received</th>
              <th scope="col"><span className={styles.srOnly}>Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence mode="popLayout" initial={false}>
              {renderTableRows()}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
      <ul className={styles.mobileReferralList} aria-label="Recent referrals">
        <AnimatePresence mode="popLayout" initial={false}>
          {renderReferralCards()}
        </AnimatePresence>
      </ul>
      {!filteredReferrals.length && (
        <div className={styles.emptyState}>
          <Search size={22} aria-hidden="true" />
          <strong>No referrals match that filter.</strong>
          <button type="button" onClick={() => { setSearch(""); setStatusFilter("All"); }}>Clear filters</button>
        </div>
      )}
      <div className={styles.tableFooter}>
        <span>Showing {filteredReferrals.length} sample referrals <span aria-hidden="true">·</span> local preview</span>
        <button type="button" onClick={() => referralSearchRef.current?.focus()}>
          Search the pipeline <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
      <ComponentMarker id="09" name="Animated List" />
    </section>
  );

  return (
    <main id="main-content" className={styles.dashboardPage} data-workspace-material={glass ? "glass" : undefined}>
      <div className={styles.dashboardLayout}>
        <aside className={styles.sidebar} data-bw-surface="structure">
          <Link className={styles.sidebarBrand} href="/ui-lab/homepage">
            <Image src="/brand-mark.png" alt="" width={32} height={32} />
            <span><strong>BridgeWay</strong><small>STAFF WORKSPACE</small></span>
          </Link>
          <div className={styles.workspacePickerWrap}>
            <button type="button" className={styles.workspacePicker} aria-expanded={workspaceOpen} onClick={() => setWorkspaceOpen((open) => !open)}>
              <span className={styles.workspaceInitial}>C</span>
              <span><strong>Cedar Network</strong><small>Sample workspace</small></span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            <AnimatePresence>
              {workspaceOpen && (
                <motion.div className={styles.workspaceMenu} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}>
                  <strong>Preview workspaces</strong>
                  <button type="button" onClick={() => { setWorkspaceOpen(false); setNotice("Cedar Network sample workspace selected."); }}>
                    <span className={styles.workspaceInitial}>C</span> Cedar Network <Check size={14} />
                  </button>
                  <button type="button" onClick={() => { setWorkspaceOpen(false); setNotice("Harbor Partners sample workspace selected."); }}>
                    <span className={`${styles.workspaceInitial} ${styles.workspaceHarbor}`}>H</span> Harbor Partners
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className={styles.sidebarSectionLabel}>WORKSPACE</div>
          {renderNavigation()}
          <div className={styles.sidebarSectionLabel}>YOUR TOOLS</div>
          <button type="button" className={styles.utilityLink} onClick={() => setNotice("Partner directory is a preview-only sample.")}>
            <UsersRound size={17} aria-hidden="true" /> Partner directory
          </button>
          <button type="button" className={styles.utilityLink} onClick={() => setNotice("Reports are sample data in this preview.")}>
            <FileText size={17} aria-hidden="true" /> Reports
          </button>
          <div className={styles.sidebarSpacer} />
          <div className={styles.sidebarHelp}>
            <span className={styles.helpGlyph}><LifeBuoy size={17} /></span>
            <span><strong>Need a hand?</strong><small>We&apos;re here to help.</small></span>
            <button type="button" aria-label="Learn about this sample workspace" onClick={() => setNotice("This is an isolated prototype with synthetic sample data.")}>
              <ExternalLink size={14} />
            </button>
          </div>
          <button
            type="button"
            className={styles.signOutButton}
            onClick={() => setNotice("Preview only — you are still signed in to your actual workspace.")}
            aria-label="Sign out preview control, no session will end"
          >
            <span className={styles.profileAvatar}>SM</span>
            <span className={styles.profileIdentity}><strong>Sam Morgan</strong><small>Team coordinator</small></span>
            <span className={styles.signOutLabel}>Sign out</span>
          </button>
          <ComponentMarker id="13" name="Expanding Sign Out" />
        </aside>

        <div className={styles.dashboardMain}>
          <header className={styles.dashboardTopbar}>
            <div className={styles.breadcrumbs}>
              <span>Workspace</span><ChevronRight size={13} aria-hidden="true" /><strong>{activeSection}</strong>
            </div>
            <div className={styles.topbarActions}>
              <span className={styles.previewNotice}><ShieldCheck size={14} aria-hidden="true" /> Synthetic data only</span>
              <TooltipInfo label="About this sample data">
                Every name, partner, and metric here is fictional. Changes stay in this browser preview.
              </TooltipInfo>
              <button type="button" className={styles.iconButton} aria-label="Sample notifications" onClick={() => setNotice("You are all caught up in this sample workspace.")}>
                <Bell size={17} aria-hidden="true" /><span className={styles.notificationDot} />
              </button>
              <button type="button" className={styles.topbarAvatar} aria-label="Preview profile menu" onClick={() => setNotice("Profile controls are for preview only.")}>SM</button>
            </div>
          </header>

          <div className={styles.pageHeading}>
            <div>
              <p className={styles.eyebrow}>LAST 30 DAYS <span>·</span> SAMPLE REPORTING WINDOW</p>
              <h1>{activeSection === "Overview" ? "Good morning, Sam" : activeSection}</h1>
              <p className={styles.pageSubheading}>
                {activeSection === "Overview"
                  ? "Here’s how your referral network is moving this month."
                  : activeSection === "Follow-up"
                    ? "A clear view of the conversations that need another touch."
                    : activeSection === "Partners"
                      ? "Your local network, connected and ready to help."
                      : "A thoughtful handoff starts with the right information."}
              </p>
            </div>
            <div className={styles.headingButtons}>
              <button type="button" className={styles.secondaryButton} onClick={copyPreviewLink}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                <span>{copied ? "Copied" : "Copy preview link"}</span>
              </button>
              <button type="button" className={styles.primaryButton} onClick={addSampleReferral}>
                <Plus size={16} aria-hidden="true" /> New referral
              </button>
            </div>
            <ComponentMarker id="12" name="Animated Copy Button" />
          </div>

          <div className={styles.sandboxBanner}>
            <span className={styles.sandboxIcon}><Sparkles size={15} aria-hidden="true" /></span>
            <span><strong>Prototype workspace</strong> — explore freely. All activity below is synthetic and stays local.</span>
            <button type="button" aria-label="Dismiss preview notice" onClick={(event) => event.currentTarget.parentElement?.remove()}><X size={15} /></button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeSection}
              className={styles.activeContent}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              {activeSection === "Overview" ? (
                <>
                  <section className={styles.metricsGrid} aria-label="Sample referral metrics">
                    {[
                      { title: "New referrals", value: 42, delta: "+12.8%", note: "vs. last month", icon: HeartHandshake, tone: "metricMint" },
                      { title: "In progress", value: 18, delta: "+4.2%", note: "vs. last month", icon: Activity, tone: "metricBlue" },
                      { title: "Completed this month", value: 126, delta: "+18.6%", note: "vs. last month", icon: CheckCheck, tone: "metricGold" },
                      { title: "Active partners", value: 34, delta: "+3 this month", note: "across your network", icon: UsersRound, tone: "metricLilac" },
                    ].map(({ title, value, delta, note, icon: Icon, tone }, index) => (
                      <motion.article
                        key={`${title}-${replayKey}`}
                        className={`${styles.metricCard} ${styles[tone]}`}
                        data-bw-surface="dashboard"
                        initial={reducedMotion || glass ? false : { opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.07 }}
                        whileHover={reducedMotion ? undefined : { y: -4 }}
                      >
                        <div className={styles.metricTop}>
                          <span>{title}</span>
                          <span className={styles.metricIcon}><Icon size={16} aria-hidden="true" /></span>
                        </div>
                        <div className={styles.metricValue}><DashboardCount key={replayKey} value={value} animateOnMount /></div>
                        <div className={styles.metricBottom}><Trend value={delta} /><span>{note}</span></div>
                      </motion.article>
                    ))}
                    <ComponentMarker id="08" name="Number Ticker" />
                  </section>

                  <section className={styles.analyticsGrid}>
                    <article className={styles.chartPanel} data-bw-surface="dashboard" aria-labelledby="activity-chart-title">
                      <div className={styles.panelHeading}>
                        <div>
                          <p className={styles.eyebrow}>YOUR NETWORK AT A GLANCE</p>
                          <h2 id="activity-chart-title">Referral activity</h2>
                        </div>
                        <TooltipInfo label="About referral activity">
                          Sample referrals received across your partner network during the selected period.
                        </TooltipInfo>
                      </div>
                      <div className={styles.chartToolbar}>
                        <div className={styles.chartTabs} role="tablist" aria-label="Chart metric">
                          {(["Referrals", "Completed"] as const).map((metric) => (
                            <button
                              type="button"
                              key={metric}
                              role="tab"
                              aria-selected={chartMetric === metric}
                              className={chartMetric === metric ? styles.chartTabActive : ""}
                              onClick={() => { setChartMetric(metric); setChartIndex(null); }}
                            >
                              {chartMetric === metric && <motion.span
                                layoutId={reducedMotion ? undefined : "lab-chart-tab-active"}
                                transition={reducedMotion ? motionPreset.instant : motionPreset.snappy}
                                className={styles.chartTabPill} />}
                              <span>{metric}</span>
                            </button>
                          ))}
                        </div>
                        <label className={styles.periodPicker}>
                          <CalendarDays size={14} aria-hidden="true" />
                          <span className={styles.srOnly}>Chart time period</span>
                          <select value={period} onChange={(event) => { setPeriod(event.target.value as Period); setChartIndex(null); }}>
                            <option>7 days</option><option>30 days</option><option>90 days</option>
                          </select>
                          <ChevronDown size={13} aria-hidden="true" />
                        </label>
                      </div>
                      <div className={styles.chartLegend}>
                        <span><i className={styles.legendDot} /> {chartMetric}</span>
                        <span className={styles.chartTrend}><ArrowUpRight size={13} /> 16.4% <span>vs. prior period</span></span>
                      </div>
                      <div className={styles.chartArea}>
                        <div className={styles.yAxis} aria-hidden="true"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
                        <svg
                          className={styles.activityChart}
                          viewBox="0 0 760 190"
                          preserveAspectRatio="none"
                          role="group"
                          aria-label={`${chartMetric} over the last ${period}`}
                          onPointerMove={updateChartHover}
                          onPointerLeave={() => setChartIndex(null)}
                        >
                          <title>{`${chartMetric} over the last ${period}`}</title>
                          <defs>
                            <linearGradient id="activity-area-fill" x1="0" x2="0" y1="0" y2="1">
                              <stop offset="0%" stopColor="var(--dark-teal)" stopOpacity=".23" />
                              <stop offset="100%" stopColor="var(--dark-teal)" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          {[20, 58, 96, 134, 172].map((y) => <line key={y} x1="20" x2="740" y1={y} y2={y} className={styles.chartGridLine} />)}
                          <motion.path d={chartCoordinates.area} fill="url(#activity-area-fill)"
                            initial={reducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }}
                            transition={glass ? motionPreset.data : { duration: 0.6 }} />
                          {glass ? <path d={chartCoordinates.line} fill="none" className={styles.chartLine} /> :
                            <motion.path d={chartCoordinates.line} fill="none" className={styles.chartLine} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: reducedMotion ? 0 : 1, ease: "easeInOut" }} />}
                          {chartCoordinates.points.map((point, index) => (
                            <circle
                              key={`${chartMetric}-${point.label}`}
                              cx={point.x}
                              cy={point.y}
                              r={chartIndex === index ? 6 : 3.5}
                              className={chartIndex === index ? styles.chartPointActive : styles.chartPoint}
                              onFocus={() => setChartIndex(index)}
                              onBlur={() => setChartIndex(null)}
                              onPointerEnter={() => setChartIndex(index)}
                              onClick={() => setChartIndex(index)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  setChartIndex(index);
                                }
                              }}
                              tabIndex={0}
                              role="button"
                              aria-label={`${point.label}: ${point.value} ${chartMetric.toLowerCase()}`}
                            />
                          ))}
                        </svg>
                        {chartIndex !== null && chartCoordinates.points[chartIndex] && (
                          <motion.div
                            className={styles.chartTooltip}
                            style={{ left: `${(chartCoordinates.points[chartIndex].x / 760) * 100}%` }}
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                          >
                            <span>{chartCoordinates.points[chartIndex].label}</span>
                            <strong>{chartCoordinates.points[chartIndex].value} <small>{chartMetric.toLowerCase()}</small></strong>
                          </motion.div>
                        )}
                        <div className={styles.xAxis} aria-hidden="true">{chartData.labels.map((label) => <span key={label}>{label}</span>)}</div>
                      </div>
                      <ComponentMarker id="11" name="Animated Tabs" />
                      <ComponentMarker id="17" name="Animated Tooltip" placement="top-left" />
                    </article>

                    <article className={styles.partnerPanel} data-bw-surface="dashboard">
                      <div className={styles.panelHeading}>
                        <div><p className={styles.eyebrow}>GROWING TOGETHER</p><h2>Top partners</h2></div>
                        <button type="button" className={styles.subtleIcon} aria-label="View all partners" onClick={() => setSection("Partners")}><ArrowRight size={16} /></button>
                      </div>
                      <p className={styles.panelDescription}>Referrals this month</p>
                      <ol className={styles.partnerRanking}>
                        {partnerRanks.map((partner, index) => (
                          <motion.li key={partner.name} initial={reducedMotion || glass ? false : { opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.07 }}>
                            <div className={styles.partnerRankText}><span className={styles.rankIndex}>0{index + 1}</span><strong>{partner.name}</strong><b>{partner.count}</b></div>
                            <div className={styles.partnerTrack}><motion.span
                              style={{ backgroundColor: partner.color, width: `${(partner.count / partnerRanks[0].count) * 100}%`, transformOrigin: "left" }}
                              initial={reducedMotion ? false : { scaleX: 0 }} animate={{ scaleX: 1 }}
                              transition={{ ...motionPreset.data, delay: index * motionTiming.stagger / 1000 }} /></div>
                          </motion.li>
                        ))}
                      </ol>
                      <button type="button" className={styles.panelLink} onClick={() => setSection("Partners")}>Explore partner network <ArrowRight size={14} /></button>
                    </article>
                  </section>

                  {renderReferralContent()}

                  <section className={styles.preferenceStepperGrid}>
                    <article className={styles.preferencesPanel} data-bw-surface="operation">
                      <div className={styles.panelHeading}>
                        <div><p className={styles.eyebrow}>MAKE IT YOURS</p><h2>Workspace preferences</h2></div>
                        <Settings2 size={17} className={styles.panelHeadingIcon} />
                      </div>
                      <div className={styles.preferenceRow}>
                        <span><strong>Partner names</strong><small>Show partner names in your referral list</small></span>
                        <button type="button" className={styles.toggleSwitch} role="switch" aria-checked={partnerNamesOn} aria-label="Show partner names" onClick={() => setPartnerNamesOn((value) => !value)}>
                          <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} />
                        </button>
                      </div>
                      <div className={styles.preferenceRow}>
                        <span><strong>Follow-up reminders</strong><small>Get a nudge when a referral needs attention</small></span>
                        <button type="button" className={styles.toggleSwitch} role="switch" aria-checked={remindersOn} aria-label="Follow-up reminders" onClick={() => setRemindersOn((value) => !value)}>
                          <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} />
                        </button>
                      </div>
                      <div className={styles.preferenceRow}>
                        <span><strong>Highlight follow-ups</strong><small>Emphasize records that need another touch</small></span>
                        <button
                          type="button"
                          className={styles.animatedCheckbox}
                          role="checkbox"
                          aria-checked={highlightFollowUps}
                          aria-label="Highlight follow-ups"
                          onClick={() => setHighlightFollowUps((value) => !value)}
                        >
                          <AnimatePresence>
                            {highlightFollowUps && <motion.svg viewBox="0 0 16 16" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} exit={{ pathLength: 0 }}><motion.path d="m3 8 3.2 3.2L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></motion.svg>}
                          </AnimatePresence>
                        </button>
                      </div>
                      <ComponentMarker id="15" name="Animated Switch" />
                      <ComponentMarker id="16" name="Animated Checkbox" placement="bottom-left" />
                    </article>

                    <article className={styles.stepperPanel} data-bw-surface="dashboard">
                      <div className={styles.stepperTop}>
                        <div><p className={styles.eyebrow}>A GOOD START</p><h2>Set up your network</h2></div>
                        <span className={styles.stepCount}>{Math.min(step + 1, steps.length)} <i>/</i> {steps.length}</span>
                      </div>
                      <div className={styles.stepProgress} aria-label={`Step ${step + 1} of ${steps.length}`}>
                        {steps.map((item, index) => (
                          <span key={item.title} className={index <= step ? styles.stepDone : ""} />
                        ))}
                      </div>
                      <div className={styles.stepDetail}>
                        <span className={styles.stepNumber}>{String(Math.min(step + 1, steps.length)).padStart(2, "0")}</span>
                        <div><strong>{steps[step].title}</strong><p>{steps[step].description}</p></div>
                      </div>
                      <div className={styles.stepperActions}>
                        <button type="button" className={styles.stepBack} onClick={() => setStep((current) => Math.max(current - 1, 0))} disabled={step === 0}>
                          <ChevronLeft size={15} /> Back
                        </button>
                        <button type="button" className={styles.stepNext} onClick={() => setStep((current) => Math.min(current + 1, steps.length - 1))}>
                          {step === steps.length - 1 ? "All set" : "Next step"} <ChevronRight size={15} />
                        </button>
                      </div>
                      <ComponentMarker id="18" name="Stepper" />
                    </article>
                  </section>
                </>
              ) : activeSection === "Partners" ? (
                <section className={styles.partnerDirectory}>
                  <div className={styles.panelHeading}>
                    <div><p className={styles.eyebrow}>YOUR LOCAL NETWORK</p><h2>Partner directory</h2></div>
                    <button type="button" className={styles.primaryButton} onClick={() => setNotice("Partner invitations are not sent from this prototype.")}><Plus size={15} /> Invite a partner</button>
                  </div>
                  <div className={styles.partnerDirectoryGrid}>
                    {partnerRanks.map((partner, index) => (
                      <motion.article key={partner.name} className={styles.partnerDirectoryCard} initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.07 }}>
                        <span className={styles.partnerDirectoryIcon} style={{ backgroundColor: `color-mix(in srgb, ${partner.color} 14%, white)` }}><Building2 size={18} style={{ color: partner.color }} /></span>
                        <div><strong>{partner.name}</strong><small>{partner.count} referrals this month</small></div>
                        <button type="button" aria-label={`Open ${partner.name} partner details`} onClick={() => setNotice(`${partner.name} is a sample partner.`)}><ArrowRight size={15} /></button>
                      </motion.article>
                    ))}
                  </div>
                  <div className={styles.partnerFootnote}><ShieldCheck size={15} /> Partner details and activity shown here are synthetic.</div>
                </section>
              ) : (
                renderReferralContent()
              )}
            </motion.div>
          </AnimatePresence>

          <footer className={styles.dashboardFooter}>
            <span>BridgeWay staff workspace <span>·</span> V3.1 prototype</span>
            <span><ShieldCheck size={13} /> No production records are connected</span>
          </footer>
        </div>
      </div>

      <div className={styles.mobileBottomBar} data-bw-surface="dock">{renderNavigation(true)}</div>

      <AnimatePresence>
        {selectedReferral && (
          <motion.div
            className={styles.popoverBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedReferral(null); }}
          >
            <motion.div
              className={styles.referralPopover}
              role="dialog"
              aria-labelledby="referral-popover-title"
              layoutId={`referral-popover-${selectedReferral.id}`}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 9, scale: 0.98 }}
            >
              <div className={styles.popoverHeader}>
                <span className={`${styles.avatar} ${styles[selectedReferral.tone]}`}>{selectedReferral.initials}</span>
                <div><span className={styles.eyebrow}>SAMPLE REFERRAL · {selectedReferral.id}</span><h2 id="referral-popover-title">{selectedReferral.name}</h2></div>
                <button ref={popoverCloseRef} type="button" className={styles.dialogClose} aria-label="Close referral details" onClick={() => setSelectedReferral(null)}><X size={17} /></button>
              </div>
              <div className={styles.popoverBody}>
                <div><span>Partner</span><strong>{partnerNamesOn ? selectedReferral.partner : "Partner hidden"}</strong></div>
                <div><span>Referral type</span><strong>{selectedReferral.service}</strong></div>
                <div><span>Status</span><strong><span className={`${styles.statusBadge} ${styles[`status${selectedReferral.status.replace(/\s/g, "")}`]}`}>{selectedReferral.status}</span></strong></div>
                <div><span>Received</span><strong>{selectedReferral.received}</strong></div>
              </div>
              <div className={styles.popoverFooter}>
                <span><ShieldCheck size={14} /> Preview data only</span>
                <button type="button" className={styles.primaryButton} onClick={() => referralAction(selectedReferral)}>
                  Update status <ArrowRight size={14} />
                </button>
              </div>
              <ComponentMarker id="10" name="Morphing Popover" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pendingChange && (
          <motion.div
            className={styles.dialogBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingChange(null); }}
          >
            <motion.div
              className={styles.confirmDialog}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
              aria-describedby="confirm-description"
              layoutId={`status-confirm-${pendingChange.referral.id}`}
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.2 }}
            >
              <button type="button" className={styles.dialogClose} aria-label="Close confirmation" onClick={() => setPendingChange(null)}><X size={17} /></button>
              <span className={styles.confirmIcon}><CheckCheck size={20} aria-hidden="true" /></span>
              <p className={styles.eyebrow}>SAMPLE WORKSPACE ACTION</p>
              <h2 id="confirm-title">{pendingChange.nextStatus === "Completed" ? "Mark this referral complete?" : "Update referral status?"}</h2>
              <p id="confirm-description">
                Move <strong>{pendingChange.referral.name}</strong> to <strong>{pendingChange.nextStatus}</strong>? This changes sample data in this preview only.
              </p>
              <div className={styles.confirmActions}>
                <button ref={dialogCancelRef} type="button" className={styles.secondaryButton} onClick={() => setPendingChange(null)}>Cancel</button>
                <button type="button" className={styles.primaryButton} onClick={confirmStatusChange}>Confirm update <ArrowRight size={14} /></button>
              </div>
              <ComponentMarker id="14" name="Morphing Dialog" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!!notice && (
          <motion.div
            className={styles.toast}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
          >
            <span><Check size={15} aria-hidden="true" /></span>
            {notice}
            <button type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={14} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
