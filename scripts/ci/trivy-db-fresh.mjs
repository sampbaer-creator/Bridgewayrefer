#!/usr/bin/env node
// Fails unless Trivy's vulnerability database was updated recently. A scan that passes on a stale database proves nothing.
// Usage: trivy --version --format json | node scripts/ci/trivy-db-fresh.mjs [max-age-hours, default 72]
let input = "";
process.stdin.on("data", chunk => { input += chunk; }).on("end", () => {
  let info;
  try { info = JSON.parse(input); } catch { console.error("trivy-db-fresh: no JSON on stdin"); process.exit(1); }
  const updated = Date.parse(info?.VulnerabilityDB?.UpdatedAt ?? "");
  if (Number.isNaN(updated)) { console.error("trivy-db-fresh: the output has no VulnerabilityDB.UpdatedAt"); process.exit(1); }
  const maxHours = Number(process.argv[2] ?? 72);
  if (!(maxHours >= 0)) { console.error("trivy-db-fresh: max age must be a non-negative number of hours"); process.exit(1); }
  const age = (Date.now() - updated) / 3_600_000;
  if (age > maxHours) { console.error(`trivy-db-fresh: the vulnerability database is ${age.toFixed(1)}h old (maximum ${maxHours}h)`); process.exit(1); }
  console.log(`trivy-db-fresh: vulnerability database is ${age.toFixed(1)}h old (maximum ${maxHours}h)`);
});
