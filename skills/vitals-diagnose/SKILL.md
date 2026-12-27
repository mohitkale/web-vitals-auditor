---
name: vitals-diagnose
description: Interpret a Lighthouse JSON result and prioritize concrete fixes. Use this when the user has a Lighthouse report and wants to know what to fix first, or when a previous lighthouse-audit run produced warnings or failures. Maps each failed metric (LCP, CLS, INP, TBT, TTI) to its likely root causes and a specific remediation.
argument-hint: "<path-to-lighthouse-report.json>"
allowed-tools: Read Grep Glob
---

# Diagnose a Lighthouse result and prioritize fixes

Read a Lighthouse JSON report, rank the failing metrics by impact, and map each failure to concrete remediations such as removing render-blocking CSS, resizing oversized images, cutting main-thread work, or deferring third-party scripts.

## Inputs

`$ARGUMENTS` is the path to a Lighthouse JSON report (the file produced by `--output=json`).

If `$ARGUMENTS` is empty, use Glob to find the newest file matching `./lighthouse-mobile-*.json` in the current directory. If none exists, ask the user for a path.

## Workflow

1. Read the JSON. Validate that `lighthouseVersion` and `audits` exist. If not, report that the file is not a Lighthouse report.
2. Extract the failing metrics based on the thresholds in `lighthouse-audit`. Order them by distance from the pass threshold, largest first.
3. For each failing metric, read the diagnostic audits listed below and extract their findings. Use the version table to pick audit IDs that exist in this report.
4. Produce a prioritized fix list. Each item names the metric it improves, the root cause, and a concrete change.

## Audit IDs by Lighthouse version

Lighthouse 13 [removed the older performance audits](https://developer.chrome.com/blog/lighthouse-13-0) from both the report and the JSON and replaced them with insight audits. Check `lighthouseVersion` first, then read the right IDs. Lighthouse 12 reports often contain both sets; prefer the insight.

| Lighthouse 13 | Lighthouse 12 and older |
|---|---|
| `lcp-breakdown-insight` | `largest-contentful-paint-element` |
| `lcp-discovery-insight` | `prioritize-lcp-image`, `lcp-lazy-loaded` |
| `render-blocking-insight` | `render-blocking-resources` |
| `image-delivery-insight` | `modern-image-formats`, `uses-optimized-images`, `uses-responsive-images`, `efficient-animated-content` |
| `document-latency-insight` | `server-response-time`, `redirects`, `uses-text-compression` |
| `cls-culprits-insight` | `layout-shifts` |
| `font-display-insight` | `font-display` |
| `inp-breakdown-insight` | `work-during-interaction` |
| `third-parties-insight` | `third-party-summary` |
| `duplicated-javascript-insight` | `duplicated-javascript` |
| `legacy-javascript-insight` | `legacy-javascript` |
| `cache-insight` | `uses-long-cache-ttl` |
| `network-dependency-tree-insight` | `critical-request-chains`, `uses-rel-preconnect` |

These IDs are the same in both: `unsized-images`, `non-composited-animations`, `bootup-time`, `mainthread-work-breakdown`, `long-tasks`, `unused-javascript`, `unused-css-rules`, `total-byte-weight`. An ID that is absent from the report means "not measured", never "passed".

To rank findings, use each audit's `metricSavings` (for example `metricSavings.LCP`, in milliseconds). `overallSavingsMs` has been deprecated since Lighthouse 12.

## Metric-to-audit map

### LCP (largest-contentful-paint)

Read these diagnostic audits:

- `lcp-breakdown-insight`: the LCP element and how its time splits into server response, load delay, load duration, and render delay. Fix the largest part first.
- `lcp-discovery-insight`: the LCP image is lazy-loaded, lacks `fetchpriority="high"`, or cannot be found in the initial HTML.
- `render-blocking-insight`: CSS or JS in `<head>` that delays first paint.
- `image-delivery-insight`: images that are too large for their display size, poorly compressed, or in an older format than WebP or AVIF.
- `document-latency-insight`: slow server response, redirects, or missing text compression. As a rough field target, [TTFB should be 0.8 s or less](https://web.dev/articles/ttfb).

### CLS (cumulative-layout-shift)

Read these diagnostic audits:

- `cls-culprits-insight`: lists the shifts and their likely causes, such as unsized images, injected iframes, or web fonts.
- `unsized-images`: images without `width` and `height` attributes.
- `font-display-insight`: fonts that hide text while loading. Note that `font-display: swap` fixes invisible text but can itself shift layout; match the fallback font's metrics to limit that.
- `non-composited-animations`: animations that shift layout instead of running on the compositor.

### INP (interaction-to-next-paint)

INP is a field metric. Lighthouse navigation runs often do not produce an INP value. When INP is present in the report, it usually comes from a timespan run. The diagnostic audits that correlate with INP are the same ones that explain TBT and long tasks:

- `bootup-time`: time spent parsing and executing JS.
- `mainthread-work-breakdown`: time categories (script evaluation, style, layout, paint).
- `third-parties-insight`: third-party scripts and their main-thread time.
- `inp-breakdown-insight`: how the slowest interaction splits into input delay, processing, and presentation delay (timespan runs only).
- `long-tasks`: tasks longer than 50 ms.

If the INP audit is missing from the report, say so and recommend measuring INP in production with the `web-vitals` JS library or CrUX.

### TBT (total-blocking-time)

Read these diagnostic audits:

- `mainthread-work-breakdown`
- `bootup-time`
- `unused-javascript`: JS delivered but not executed.
- `unused-css-rules`: CSS delivered but not applied.
- `duplicated-javascript-insight`: modules included more than once.
- `legacy-javascript-insight`: polyfills and transforms modern browsers do not need.

### TTI (interactive)

TTI shares root causes with TBT. Focus on `mainthread-work-breakdown` and `bootup-time`.

## Output format

Group findings by metric, ordered by impact. Each finding should include a file path or selector from the report when available, and the estimated savings Lighthouse reports.

```
Report: ./lighthouse-mobile-2026-04-17T120000.json
Failing metrics: LCP 3.9 s [warn], TBT 780 ms [fail], INP 420 ms [warn]

Priority 1: TBT 780 ms [fail]
Main cause: 1.9 s of main-thread script evaluation from third-party scripts.
Fixes:
- Defer analytics.vendor.com/loader.js (blocks 420 ms). Load it after the `load` event or with `defer`.
- Remove duplicated lodash (saves 84 KB, 180 ms on low-end mobile). See bundle-analyze.
- Drop legacy ES5 bundles for modern browsers (saves 120 ms). Configure target to `es2020` in your bundler.

Priority 2: LCP 3.9 s [warn]
LCP element: <img src="/hero.jpg"> in the first fold.
Fixes:
- Serve the hero as AVIF or WebP (saves 240 KB, 0.6 s on 3G).
- Add `fetchpriority="high"` to the `<img>`. Preload it only if it is not in the initial HTML.
- Add explicit `width` and `height` to the `<img>` tag to reserve layout.

Priority 3: INP 420 ms [warn]
Main cause: long task of 340 ms on first click, from hydration of a large React tree.
Fixes:
- Split the route component with `React.lazy` to defer hydration of below-the-fold content.
- Move heavy computation off the main thread with a Web Worker, or chunk with `scheduler.yield()`.
```

## Example

User input:

```
/web-vitals-auditor:vitals-diagnose ./lighthouse-mobile-2026-04-17T120000.json
```

Steps taken:

1. Read the file. Confirm it is a valid Lighthouse JSON.
2. Check each metric against its threshold.
3. For every failing metric, read its diagnostic audits.
4. Produce the grouped fix list shown above.
5. If any fix points at a bundle problem, suggest `/web-vitals-auditor:bundle-analyze`. If it points at images, suggest `/web-vitals-auditor:image-audit`. If it points at fonts, suggest `/web-vitals-auditor:font-audit`.

## Do not

- Do not guess causes that are not in the report. If a diagnostic audit is missing, say so.
- Do not list every single Lighthouse suggestion. The point is to prioritize, so keep to the top three per metric.
- Do not propose fixes that require assumptions you cannot verify (for example, a specific CDN). Name the pattern and let the user pick the vendor.
- Do not rewrite code in this skill. Suggest changes, and let the user decide to edit.
