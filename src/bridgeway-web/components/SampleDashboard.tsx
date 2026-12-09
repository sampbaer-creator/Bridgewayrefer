"use client";

import { useEffect, useState } from "react";
import { Check, Clock3, CreditCard, Inbox, LayoutDashboard, Network, Radio, Settings, Users, type LucideIcon } from "lucide-react";
import WorkspaceOverview from "./WorkspaceOverview";
import { DashboardMetric, MetricChange } from "./DashboardMetric";
import { sampleQueue, sampleReport } from "../lib/sample-dashboard";

const navigation: [string, LucideIcon][] = [
  ["Overview", LayoutDashboard],
  ["Referrals", Inbox],
  ["Network", Network],
  ["Billing", CreditCard],
  ["Settings", Settings],
];

/**
 * The real staff Overview (same components and styles as /staff) filled with sample numbers,
 * for the public "What you get" page. Nothing here reads or writes workspace data.
 */
export default function SampleDashboard() {
  const [month, setMonth] = useState(sampleReport.month);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const trend = sampleReport.trend;
  const index = Math.max(0, trend.findIndex(row => row.month === month));
  const current = trend[index];
  const previous = trend[index - 1];
  const upTo = trend.slice(0, index + 1);
  const report = { ...sampleReport, month, total: current.total, linkOpens: current.opens, outcomes: current.outcomes };
  const change = (value: number) => previous ? <MetricChange change={value} label="vs last month" /> : undefined;

  return <main className="staff-shell phase-one workspace-v3" id="main-content" data-sample-dashboard>
    <aside className="staff-sidebar" aria-label="Sample workspace navigation">
      <div className="v3-workspace-brand">
        <span className="staff-sidebar-brand"><img src="/brand-logo.png" alt="BridgeWayRefer" width={1508} height={518} /></span>
      </div>
      <nav className="staff-sidebar-nav" aria-label="Sample workspace sections">
        <div className="staff-nav-group" role="group" aria-label="Workspace">
          <p className="staff-nav-group-title" aria-hidden="true">Workspace</p>
          {navigation.map(([label, Icon], i) => <a key={label} href="#overview" className={i === 0 ? "is-active" : undefined} aria-current={i === 0 ? "location" : undefined} title={label}>
            <Icon className="staff-nav-icon" size={20} strokeWidth={1.65} aria-hidden="true" /><span className="staff-nav-label">{label}</span>
          </a>)}
        </div>
        <div className="staff-nav-group v3-workspace-extra" role="group" aria-label="Workspace access">
          <a href="#overview" title="Team"><Users className="staff-nav-icon" size={20} strokeWidth={1.65} aria-hidden="true" /><span className="staff-nav-label">Team</span></a>
        </div>
      </nav>
    </aside>
    <div className="staff-main-column">
      <header className="staff-topbar">
        <span className="v3-mobile-brand"><img src="/brand-logo.png" alt="" width={1508} height={518} /></span>
        <div className="v3-workspace-crumb"><b>Sample Dental Group</b> / Overview</div>
      </header>
      <div className="staff-content">
        <WorkspaceOverview report={report} availableMonths={sampleReport.availableMonths} month={month} onMonth={setMonth}
          compact={compact} refreshing={false} onRefresh={() => undefined}
          metrics={<>
            <DashboardMetric label="Submissions" tone="sage" icon={Inbox} value={current.total} status="ready" scope="sample" trend={upTo.map(row => row.total)} primary>{previous && change(current.total - previous.total)}</DashboardMetric>
            <DashboardMetric label="Referral link opens" tone="blue" icon={Radio} value={current.opens} status="ready" scope="sample" trend={upTo.map(row => row.opens)}>{previous && change(current.opens - previous.opens)}</DashboardMetric>
            <DashboardMetric label="Completed referrals" tone="lavender" icon={Check} value={current.outcomes} status="ready" scope="sample" trend={upTo.map(row => row.outcomes)}>{previous && change(current.outcomes - previous.outcomes)}</DashboardMetric>
            <DashboardMetric label="Needs attention" tone="amber" icon={Clock3} value={sampleQueue.length} status="ready" scope="sample">
              <span>1 new</span>
            </DashboardMetric>
          </>}
          queues={<section className="v3-overview-queues" aria-label="Follow-up"><div className="workbench-queues">
            <section className="card staff-attention workbench-attention" aria-labelledby="sample-attention-title">
              <header><h2 id="sample-attention-title">Needs attention</h2></header>
              <ul>{sampleQueue.map(item => <li key={item.name}>
                <span className="workbench-referral">
                  <span><strong>{item.name}</strong><small>{item.partner} · {item.service}</small></span>
                  <span className="staff-badge">{item.badge}</span>
                </span>
              </li>)}</ul>
            </section>
            <section className="card bw-workspace-nfc" aria-labelledby="sample-nfc-title">
              <div className="bw-nfc-card-art" aria-hidden="true">
                <Radio size={18} />
                <img src="/brand-mark-white.png" alt="" width={36} height={36} />
                <span>BridgeWayRefer</span>
              </div>
              <div>
                <h2 id="sample-nfc-title">Your NFC cards</h2>
                <p>View card assignments, copy referral links, and preview the patient form.</p>
              </div>
            </section>
          </div></section>}
        />
      </div>
    </div>
  </main>;
}
