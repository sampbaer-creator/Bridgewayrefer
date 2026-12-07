"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { useReducedMotionPreference } from "../lib/reduced-motion";
import { DashboardCount, DashboardIndicator } from "./DashboardMotion";
import { motionPreset } from "../lib/motion";
import type { OfficeCounts, PeriodPoint, Report } from "../lib/api";

const monthAbbreviation = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

function chartMonth(month: string) {
  if (month.length === 4) return month;
  return monthAbbreviation.format(new Date(month + "-15T12:00:00Z"));
}

function OutcomeChart({ trend, compact }: { trend: PeriodPoint[]; compact: boolean }) {
  const reducedMotion = useReducedMotionPreference();
  const [cursor, setCursor] = useState<number | null>(null);
  const index = Math.min(cursor ?? trend.length - 1, trend.length - 1);
  const active = trend[index];
  const step = Math.max(1, Math.ceil(Math.max(...trend.flatMap(row => [row.total, row.outcomes])) / 4));
  const plotWidth = compact ? 390 : 810;
  const right = plotWidth - 20;
  const tickWidth = (right - 48) / trend.length;
  const x = (i: number) => 48 + tickWidth * (i + .5);
  const y = (value: number) => 216 - value * 185 / (4 * step);
  return <>
    <div className="v3-chart-legend"><span>Submissions</span><span>First completions</span></div>
    <svg className="v3-outcome-plot" viewBox={`0 0 ${plotWidth} 252`} role="img" aria-label="Submissions and first completions. Exact counts are in the chart data table.">
      {[0, 1, 2, 3, 4].map(tick => <g key={tick}><text x="37" y={y(tick * step)} textAnchor="end" dominantBaseline="middle">{tick * step}</text><line x1="46" x2={right} y1={y(tick * step)} y2={y(tick * step)} /></g>)}
      {trend.map((row, i) => <g key={row.month}>
        <motion.rect initial={reducedMotion ? false : { opacity: .65 }} animate={{ opacity: 1 }} transition={reducedMotion ? motionPreset.instant : motionPreset.data} x={x(i) - tickWidth * .31} y={y(row.total)} width={tickWidth * .62} height={216 - y(row.total)} rx="3" />
        {(!compact || trend.length <= 6 || i % 2 === 0) && <text x={x(i)} y="239" textAnchor="middle">{chartMonth(row.month)}</text>}
      </g>)}
      <polyline className="v3-chart-line" pathLength={1} points={trend.map((row, i) => `${x(i)},${y(row.outcomes)}`).join(" ")} />
      {trend.map((row, i) => <circle key={row.month} cx={x(i)} cy={y(row.outcomes)} r={index === i ? 5 : 3.5} />)}
    </svg>
    <div className="v3-chart-controls">
      <button type="button" aria-label="Previous chart interval" disabled={index === 0} onClick={() => setCursor(index - 1)}>&lsaquo;</button>
      <span aria-live="polite">{active.month} · {active.total} submissions · {active.outcomes} first completions</span>
      <button type="button" aria-label="Next chart interval" disabled={index === trend.length - 1} onClick={() => setCursor(index + 1)}>&rsaquo;</button>
    </div>
    <details><summary>View chart data</summary><div className="table-scroll"><table className="office-table">
      <thead><tr><th scope="col">Month</th><th scope="col">Submissions</th><th scope="col">First completions</th></tr></thead>
      <tbody>{trend.map(row => <tr key={row.month}><th scope="row">{row.month}</th><td>{row.total}</td><td>{row.outcomes}</td></tr>)}</tbody>
    </table></div></details>
  </>;
}

function ReceivingOfficeCounts({ rows }: { rows: OfficeCounts[] }) {
  return <section className="v3-screen-panel" aria-labelledby="receiving-office-counts">
    <h2 id="receiving-office-counts">Receiving offices</h2>
    {rows.length ? <div className="table-scroll"><table className="office-table">
      <thead><tr><th scope="col">Office</th><th scope="col">Submissions</th><th scope="col">First completions</th><th scope="col">Link opens</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.officeId}><th scope="row">{row.name}</th><td>{row.total}</td><td>{row.outcomes}</td><td>{row.opens}</td></tr>)}</tbody>
    </table></div> : <p className="staff-chart-empty" role="status">No receiving-office activity for this period.</p>}
  </section>;
}

export default function OfficeReport({ report, month, onMonth, refreshing, onRefresh, compact, availableMonths = report?.availableMonths || [] }: { report: Report | null; month: string; onMonth: (month: string) => void; refreshing: boolean; compact: boolean; onRefresh: () => void; availableMonths?: string[] }) {
  const [view, setView] = useState("partners"), [metric, setMetric] = useState("forms"), [partner, setPartner] = useState("");
  const rows = report?.offices || [];
  const values = report?.trend?.map(t => metric === "forms" ? partner ? t.offices[partner] || 0 : t.total : partner ? t.officeOpens[partner] || 0 : t.opens) || [];
  const peak = Math.max(1, ...rows.flatMap(r => [r.count, r.opens, r.outcomes]));
  const trendPeak = Math.max(1, ...values);
  const selectedIndex = availableMonths.indexOf(month || report?.month || "");
  const openRanks = rows.filter(row => row.officeId !== "direct" && row.opens > 0).sort((a, b) => b.opens - a.opens);
  const [period, setPeriod] = useState<"Monthly" | "Yearly" | "All time">("Monthly");
  const [year, setYear] = useState("");
  const periods = report?.periods;
  const selectedYear = periods?.years.find(item => item.label === year) ?? periods?.years.at(-1);
  const annualTrend = periods?.years.map(item => item.months.reduce(
    (total, point) => ({ month: item.label, total: total.total + point.total, outcomes: total.outcomes + point.outcomes, opens: total.opens + point.opens }),
    { month: item.label, total: 0, outcomes: 0, opens: 0 })) ?? [];
  const chart = period === "Yearly" ? selectedYear?.months ?? [] : annualTrend;
  return <section id="office-report" className="report-section v3-report" aria-labelledby="report-title">
    <header className="v3-section-heading v3-report-heading">
      <div><h1 id="report-title">Analytics</h1><p>{report ? `${report.monthLabel} · Mountain Time` : "Mountain Time"}</p></div>
      {periods && <div className="chart-switch" data-glass="segmented" role="group" aria-label="Reporting period">
        {(["Monthly", "Yearly", "All time"] as const).map(value => <button key={value} aria-pressed={period === value} onClick={() => setPeriod(value)}>{period === value && <DashboardIndicator group="report-period" />}<span>{value}</span></button>)}
      </div>}
      {period === "Monthly" && <div className="month-controls v3-report-period">
      <button className="icon-button" aria-label="Previous month" disabled={selectedIndex < 0 || selectedIndex >= availableMonths.length - 1} onClick={() => onMonth(availableMonths[selectedIndex + 1])}>←</button>
      <label htmlFor="report-month" className="sr-only">Reporting month</label><select id="report-month" value={month || report?.month || ""} onChange={e => onMonth(e.target.value)}>{!availableMonths.length && <option>Loading months…</option>}{availableMonths.map(m => <option key={m} value={m}>{new Date(m + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</option>)}</select>
      <button className="icon-button" aria-label="Next month" disabled={selectedIndex <= 0} onClick={() => onMonth(availableMonths[selectedIndex - 1])}>→</button>
    </div>}
    {period === "Yearly" && selectedYear && <label>Reporting year<select value={selectedYear.label} onChange={event => setYear(event.target.value)}>
      {[...(periods?.years ?? [])].reverse().map(item => <option key={item.label}>{item.label}</option>)}
    </select></label>}
    </header>
    {period !== "Monthly" ? <>
      <section className="v3-screen-panel v3-outcomes" aria-labelledby="v3-outcome-title">
        <h2 id="v3-outcome-title">Referral outcomes over time</h2>
        <p>{period === "All time" ? "Submissions and first completions by year" : "Submissions and first completions by month"}</p>
        {chart.length ? <OutcomeChart key={period + (selectedYear?.label ?? "")} trend={chart} compact={compact} /> : <p role="status">No activity to report.</p>}
      </section>
      <ReceivingOfficeCounts rows={period === "Yearly" ? selectedYear?.offices ?? [] : periods?.allTimeOffices ?? []} />
    </> : <>
    <section className="v3-screen-panel v3-outcomes" aria-labelledby="v3-outcome-title">
      <header><div><h2 id="v3-outcome-title">Referral outcomes over time</h2><p>Submissions and first completions by month</p></div>
        {typeof report?.outcomes === "number" && <strong className="v3-outcome-total"><DashboardCount value={report.outcomes} /><small>completed</small></strong>}
      </header>
      {report?.trend?.length ? <OutcomeChart key={report.month} trend={report.trend} compact={compact} /> :
        <p className="staff-chart-empty" role="status">{refreshing ? "Loading referral outcomes…" : "No monthly outcome series is available."}</p>}
    </section>
    <div className="v3-screen-pair v3-analytics-pair">
      <section className="v3-screen-panel" aria-labelledby="v3-partner-outcomes">
        <h2 id="v3-partner-outcomes">Referring partners</h2><p>Submissions and completions in the selected month</p>
        <div className="table-scroll"><table className="office-table"><thead><tr><th scope="col">Partner</th><th scope="col">Submissions</th><th scope="col">Completions</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.officeId}><th scope="row">{row.name}{!row.active && " (inactive)"}</th><td>{row.count}</td><td>{row.outcomes}</td></tr>)}</tbody>
        </table></div>
        {!rows.length && <p className="staff-chart-empty">{refreshing ? "Loading referring partners…" : "No partner breakdown available."}</p>}
      </section>
      <section className="v3-screen-panel" aria-labelledby="v3-open-ranks">
        <h2 id="v3-open-ranks">Link opens by partner</h2><p>Card referral link visits during the period</p>
        {openRanks.length ? <ul className="v3-partner-ranks">{openRanks.map(row => <li key={row.officeId}>
          <div><span>{row.name}</span><b><DashboardCount value={row.opens} /></b></div>
          <div className="v3-rank-track" aria-hidden="true"><span style={{width: `${row.opens / openRanks[0].opens * 100}%`}} /></div>
        </li>)}</ul> : <p className="staff-chart-empty">{refreshing ? "Loading link opens…" : "No partner link opens in this period."}</p>}
      </section>
    </div>
    {periods && <ReceivingOfficeCounts rows={periods.monthOffices} />}
    <button className="secondary v3-report-refresh" type="button" onClick={onRefresh} disabled={refreshing} aria-label="Refresh analytics">{refreshing ? "Refreshing…" : "Refresh analytics"}</button>
    <p className="hint">Link opens include visits from NFC cards and shared referral links. First completions count toward the month they were recorded. Older records without status history use their last recorded update.</p>
    <div className="report-summary" aria-live="polite">
      <div className="summary-card summary-primary"><p>Submitted referrals</p><strong>{report ? <DashboardCount value={report.total} /> : "—"}</strong><small>{report ? report.hasSubmissions ? `${report.previousTotal} in the previous month` : "No submissions this month" : "Loading monthly totals"}</small></div>
      <div className="summary-card"><p>{report?.outcomeLabel || "Reached outcome"}</p><strong>{report ? <DashboardCount value={report.outcomes} /> : "—"}</strong><small>Counted by the date the outcome was recorded</small></div>
      <div className="summary-card"><p>Referral link opens</p><strong>{report ? <DashboardCount value={report.linkOpens} /> : "—"}</strong><small>Opens counted separately from requests</small></div>
      <div className="summary-card"><p>Referring partners</p><strong>{report ? <DashboardCount value={report.referringOffices} /> : "—"}</strong><small>Partners with submissions</small></div>
    </div>
    <div className="report-grid"><section className="v3-screen-panel chart-card" aria-labelledby="chart-title">
      <div className="chart-toolbar"><div><h3 id="chart-title">{view === "partners" ? "Submissions by partner" : "Monthly trend"}</h3><p className="muted">{report?.monthLabel || "Updating as requests arrive"}</p></div><div className="chart-switch" role="group" aria-label="Chart view"><button aria-pressed={view === "partners"} onClick={() => setView("partners")}>By partner</button><button aria-pressed={view === "trend"} onClick={() => setView("trend")}>Monthly trend</button></div></div>
      {view === "trend" && <div className="trend-controls"><label htmlFor="trend-metric">Measure</label><select id="trend-metric" value={metric} onChange={e => setMetric(e.target.value)}><option value="forms">Submitted referrals</option><option value="opens">Referral link opens</option></select><label htmlFor="trend-partner">Partner</label><select id="trend-partner" value={partner} onChange={e => setPartner(e.target.value)}><option value="">All partners</option>{rows.map(r => <option value={r.officeId} key={r.officeId}>{r.name}</option>)}</select><p className="hint">12 months ending in the selected month. Current-month data is month to date.</p></div>}
      {!report ? <p className="empty">Loading partner counts…</p> : !report.hasSubmissions && report.linkOpens === 0 && report.outcomes === 0 ? <p className="empty">No referral or link activity in this month.</p> : view === "partners" ? <div className="office-bars">{rows.length === 0 ? <p className="empty">No partner submissions yet.</p> : rows.map(r => <div className="office-bar-row" key={r.officeId}><div className="office-bar-label">{r.name}{!r.active && " (inactive)"}</div><div className="bar-track"><div className="bar-opens" style={{ width: `${r.opens / peak * 100}%` }}/><div className="bar-forms" style={{ width: `${r.count / peak * 100}%` }}/></div><small>{r.count} requests · {r.outcomes} outcomes recorded this month · {r.opens} opens</small></div>)}</div>
        : <><svg className="trend-svg" viewBox="0 0 660 230" role="img" aria-labelledby="trend-svg-title"><title id="trend-svg-title">12-month {metric === "forms" ? "submitted referral" : "partner link open"} trend. Exact values are in the table below.</title><path d="M30 15V195H640" fill="none" stroke="#dce1e6"/><polyline points={values.map((v, i) => `${30 + i * 55},${190 - v / trendPeak * 160}`).join(" ")} fill="none" stroke="#285b89" strokeWidth="3"/>{values.map((v, i) => <g key={i}><circle cx={30 + i * 55} cy={190 - v / trendPeak * 160} r="4" fill="#10243c"/><text x={30 + i * 55} y={215} textAnchor="middle" fontSize="10">{chartMonth(report.trend[i].month)}</text><text x={30 + i * 55} y={180 - v / trendPeak * 160} textAnchor="middle" fontSize="11">{v}</text></g>)}</svg><details><summary>View monthly numbers</summary><table className="office-table"><thead><tr><th>Month</th><th>Count</th></tr></thead><tbody>{report.trend.map((t, i) => <tr key={t.month}><td>{t.month}</td><td>{values[i]}</td></tr>)}</tbody></table></details></>}
      <p className="chart-footnote">Light blue = referral link opens; navy = submitted referrals. Outcomes are counted from referral status history by recorded outcome month.</p>
    </section><section className="v3-screen-panel table-card"><div className="table-heading"><h3>Partner breakdown</h3><span className="muted">{report?.monthLabel}</span></div><div className="table-scroll"><table className="office-table"><thead><tr><th scope="col">Referring partner</th><th scope="col">Opens</th><th scope="col">Requests</th><th scope="col">Outcomes recorded</th></tr></thead><tbody>{rows.map(r => <tr key={r.officeId}><th scope="row">{r.name}{!r.active && <small> · Inactive</small>}</th><td>{r.opens}</td><td>{r.count}</td><td>{r.outcomes}</td></tr>)}</tbody><tfoot><tr><th>Total</th><td>{report?.linkOpens ?? 0}</td><td>{report?.total ?? 0}</td><td>{report?.outcomes ?? 0}</td></tr></tfoot></table></div>{!!report?.invalidDates && <p className="notice">{report.invalidDates} records have invalid dates and were excluded.</p>}</section></div>
    </>}
  </section>;
}

