#!/usr/bin/env node
// Final gate for the verification workflow. Reads the `needs` context as JSON (env RESULTS) and exits 1 unless every
// needed job finished with result "success". A failed, cancelled or skipped job all count as failure, so a gate job
// can never turn green because an upstream job did not actually run.
let needs;
try { needs = JSON.parse(process.env.RESULTS ?? ""); } catch { console.error("require-success: RESULTS is not valid JSON"); process.exit(1); }
if (!needs || typeof needs !== "object" || Object.keys(needs).length === 0) { console.error("require-success: no jobs to evaluate"); process.exit(1); }
let bad = 0;
for (const [job, info] of Object.entries(needs)) {
  const result = info?.result ?? "unknown";
  console.log(`${result.padEnd(10)} ${job}`);
  if (result !== "success") bad++;
}
if (bad) { console.error(`require-success: ${bad} job(s) did not succeed`); process.exit(1); }
console.log("require-success: all blocking jobs succeeded");
