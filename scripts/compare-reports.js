#!/usr/bin/env node
const fs = require("fs");

const USAGE = "Usage: compare-reports.js --before <report.json>... --after <report.json>...";
const MIN_RUNS = 3;

const ms = v => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);
const kib = v => `${Math.round(v / 1024).toLocaleString("en-US")} KiB`;
const audit = id => r => r.audits[id] && r.audits[id].numericValue;
const transfer = type => r => {
  const details = (r.audits["resource-summary"] || {}).details;
  const item = details && details.items && details.items.find(i => i.resourceType === type);
  return item && item.transferSize;
};

// minChange is the smallest difference worth reporting, in the metric's own unit.
const METRICS = [
  { name: "Performance score", get: r => r.categories.performance.score * 100, format: v => String(Math.round(v)), minChange: 3, higherIsBetter: true },
  { name: "LCP", get: audit("largest-contentful-paint"), format: ms, minChange: 100 },
  { name: "CLS", get: audit("cumulative-layout-shift"), format: v => v.toFixed(3), minChange: 0.01 },
  { name: "INP", get: audit("interaction-to-next-paint"), format: ms, minChange: 20 },
  { name: "TBT", get: audit("total-blocking-time"), format: ms, minChange: 50 },
  { name: "FCP", get: audit("first-contentful-paint"), format: ms, minChange: 100 },
  { name: "Speed Index", get: audit("speed-index"), format: ms, minChange: 100 },
  { name: "Total transfer", get: audit("total-byte-weight"), format: kib, minChange: 5 * 1024 },
  { name: "JavaScript", get: transfer("script"), format: kib, minChange: 5 * 1024 },
  { name: "Images", get: transfer("image"), format: kib, minChange: 5 * 1024 }
];

function fail(message) {
  console.error(message);
  process.exit(2);
}

function parseArgs(argv) {
  const files = { before: [], after: [] };
  let side = null;
  for (const arg of argv) {
    if (arg === "--before" || arg === "--after") side = arg.slice(2);
    else if (side && !arg.startsWith("--")) files[side].push(arg);
    else fail(`Unexpected argument: ${arg}\n${USAGE}`);
  }
  if (!files.before.length || !files.after.length) fail(USAGE);
  const shared = files.before.find(f => files.after.includes(f));
  if (shared) fail(`${shared} is listed as both before and after.`);
  return files;
}

function load(file) {
  let report;
  try {
    report = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    fail(`Cannot read ${file}: ${error.message}`);
  }
  if (!report || !report.lighthouseVersion || !report.audits) fail(`${file} is not a Lighthouse JSON report.`);
  if (report.runtimeError && report.runtimeError.code) fail(`${file} is a failed run (${report.runtimeError.code}). Run that audit again.`);
  const performance = report.categories && report.categories.performance;
  if (!performance || typeof performance.score !== "number") fail(`${file} has no performance score.`);
  return report;
}

const unique = values => [...new Set(values)];

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// Query strings can carry preview tokens, and this output is meant for a public pull request.
function pageUrl(report) {
  const raw = report.finalDisplayedUrl || report.finalUrl || report.requestedUrl || "";
  try {
    const url = new URL(raw);
    return url.origin + url.pathname;
  } catch {
    return "unknown page";
  }
}

const cell = text => String(text).replace(/\s+/g, " ").replace(/[\\|`<>[\]]/g, "\\$&");

function compareMetric(metric, before, after) {
  const values = reports => reports.map(metric.get).filter(v => typeof v === "number" && Number.isFinite(v));
  const b = values(before);
  const a = values(after);
  if (!b.length || !a.length) return null;

  const show = list => {
    const mid = metric.format(median(list));
    const low = metric.format(Math.min(...list));
    const high = metric.format(Math.max(...list));
    return low === high ? mid : `${mid} (${low} to ${high})`;
  };
  const delta = median(a) - median(b);
  const magnitude = metric.format(Math.abs(delta));
  const change = Number.parseFloat(magnitude) === 0 ? "0" : `${delta > 0 ? "+" : "-"}${magnitude}`;

  let result;
  const overlap = Math.min(...a) <= Math.max(...b) && Math.min(...b) <= Math.max(...a);
  if (Math.abs(delta) < metric.minChange) result = "No clear change";
  else if (Math.min(b.length, a.length) < MIN_RUNS) result = "Not enough runs";
  else if (overlap) result = "No clear change";
  else result = delta > 0 === Boolean(metric.higherIsBetter) ? "Better" : "Worse";

  return { name: metric.name, before: show(b), after: show(a), change, result };
}

function compareAudits(before, after) {
  const verdict = (reports, id) => {
    const scores = reports.map(r => r.audits[id] && r.audits[id].score);
    if (scores.some(s => typeof s !== "number")) return null;
    if (scores.every(s => s >= 0.9)) return "pass";
    return scores.every(s => s < 0.9) ? "fail" : null;
  };
  const metricIds = new Set(["largest-contentful-paint", "cumulative-layout-shift", "interaction-to-next-paint", "total-blocking-time", "first-contentful-paint", "speed-index", "interactive", "max-potential-fid"]);
  const fixed = [];
  const broken = [];
  if (Math.min(before.length, after.length) < MIN_RUNS) return { fixed, broken };
  for (const id of Object.keys(after[0].audits)) {
    if (metricIds.has(id)) continue;
    const from = verdict(before, id);
    const to = verdict(after, id);
    if (from === "fail" && to === "pass") fixed.push(id);
    if (from === "pass" && to === "fail") broken.push(id);
  }
  return { fixed, broken };
}

function main() {
  const files = parseArgs(process.argv.slice(2));
  const before = files.before.map(load);
  const after = files.after.map(load);
  const all = [...before, ...after];

  const formFactors = unique(all.map(r => (r.configSettings || {}).formFactor || "unknown"));
  if (formFactors.length > 1) fail(`Reports mix ${formFactors.join(" and ")} runs. Compare one form factor at a time.`);

  const warnings = [];
  const versions = unique(all.map(r => r.lighthouseVersion));
  if (versions.length > 1) warnings.push(`The reports come from different Lighthouse versions (${versions.join(", ")}), so scores and audits may differ for that reason alone.`);
  const throttling = unique(all.map(r => (r.configSettings || {}).throttlingMethod || "unknown"));
  if (throttling.length > 1) warnings.push(`The reports use different throttling (${throttling.join(", ")}), so timings are not comparable.`);
  const urls = side => unique(side.map(pageUrl));
  const beforeUrls = urls(before);
  const afterUrls = urls(after);
  if (beforeUrls.length > 1 || afterUrls.length > 1) warnings.push("One side contains reports for more than one page.");
  else if (beforeUrls[0] !== afterUrls[0]) warnings.push("The before and after reports are for different addresses. Check that they serve the same page.");
  if (Math.min(before.length, after.length) < MIN_RUNS) {
    warnings.push(`Lighthouse results vary between runs of the same page. Use at least ${MIN_RUNS} runs per side, ideally 5, before trusting a change.`);
  }

  const rows = METRICS.map(m => compareMetric(m, before, after)).filter(Boolean);
  const audits = compareAudits(before, after);
  const names = result => rows.filter(r => r.result === result).map(r => r.name);
  const summary = [
    names("Better").length && `**Better:** ${names("Better").join(", ")}.`,
    names("Worse").length && `**Worse:** ${names("Worse").join(", ")}.`
  ].filter(Boolean).join(" ") || (names("Not enough runs").length ? "**Not enough runs to call a change.**" : "**No clear change.**");

  const runs = n => `${n} ${n === 1 ? "run" : "runs"}`;
  const lines = [
    `### Performance comparison (${formFactors[0]})`,
    "",
    summary,
    "",
    "| Metric | Before | After | Change | Result |",
    "|---|---|---|---|---|",
    ...rows.map(r => `| ${r.name} | ${r.before} | ${r.after} | ${r.change} | ${r.result} |`),
    ""
  ];
  if (audits.fixed.length) lines.push(`**Now passing:** ${audits.fixed.map(id => `\`${id}\``).join(", ")}`, "");
  if (audits.broken.length) lines.push(`**Now failing:** ${audits.broken.map(id => `\`${id}\``).join(", ")}`, "");
  for (const warning of warnings) lines.push(`> **Note:** ${warning}`, "");
  lines.push(
    `Before: ${beforeUrls.map(cell).join(", ")} (${runs(before.length)}). After: ${afterUrls.map(cell).join(", ")} (${runs(after.length)}). Lighthouse ${versions.map(cell).join(", ")}. Values are medians, with the range in brackets. This is lab data, not real-user data.`
  );
  process.stdout.write(lines.join("\n") + "\n");
}

main();
