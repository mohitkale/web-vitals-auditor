---
name: lighthouse-audit
description: Run Lighthouse against a URL in both desktop and mobile form factors and summarize Core Web Vitals. Use this when the user asks to audit a page, check Web Vitals, measure page speed, or score a URL against Lighthouse. Parses the JSON output and reports LCP, CLS, INP, TBT, and TTI with pass, warn, and fail thresholds. Needs Node 22.19 or later.
allowed-tools: Bash(npx --yes lighthouse@13.9.1 *) Read Write Grep
---

# Run a Lighthouse audit and summarize Core Web Vitals

Run Lighthouse against a URL twice (desktop and mobile), save the JSON reports to the current directory with timestamped filenames, parse them, and produce a short table of Core Web Vitals with a pass, warn, or fail on each metric.

## Inputs

You need the URL to audit. It must begin with `http://` or `https://`.

If the user did not give one, or it does not look like a URL, ask the user for a URL and stop. Do not make up a default target.

## Workflow

1. Build a timestamp string in the form `YYYY-MM-DDTHHMMSS`. Use it to name two output files so repeated runs do not overwrite prior reports: `./lighthouse-desktop-<ts>.json` and `./lighthouse-mobile-<ts>.json`.
2. Announce the two commands about to run and the output paths.
3. Run the desktop audit. The `desktop` preset sets a desktop form factor plus desktop throttling.
4. Run the mobile audit. Lighthouse defaults to a mobile form factor. Pass `--form-factor=mobile` explicitly so the intent is clear.
5. Read both JSON files. Extract these audit IDs from `audits`:
   - `largest-contentful-paint` (LCP)
   - `cumulative-layout-shift` (CLS)
   - `interaction-to-next-paint` (INP). In standard navigation mode Lighthouse may not produce an INP value because INP requires recorded user interactions. If the audit is missing or its `numericValue` is null, mark INP as `n/a` and note that INP requires a timespan run or field data from CrUX.
   - `total-blocking-time` (TBT)
   - `interactive` (TTI)
6. Also extract `categories.performance.score` (0 to 1) for each run.
7. Produce the report in the format below.

## Exact commands

Desktop run:

```bash
npx --yes lighthouse@13.9.1 "<url>" \
  --preset=desktop \
  --output=json \
  --output-path=./lighthouse-desktop-<ts>.json \
  --chrome-flags="--headless=new" \
  --quiet
```

Mobile run:

```bash
npx --yes lighthouse@13.9.1 "<url>" \
  --form-factor=mobile \
  --output=json \
  --output-path=./lighthouse-mobile-<ts>.json \
  --chrome-flags="--headless=new" \
  --quiet
```

Replace `<url>` with the target and `<ts>` with the timestamp (for example `2026-04-17T120000`).

## If Chrome does not start

Chrome runs pages in a sandbox, which protects the computer from harmful pages. Keep it on.

The sandbox [cannot start in some places](https://pptr.dev/troubleshooting#setting-up-chrome-linux-sandbox), mainly in Linux containers or when Chrome runs as root. Only if Chrome fails with a sandbox error there, tell the user what it means, and then change the flag to `--chrome-flags="--headless=new --no-sandbox"`. Use it only for pages the user trusts. Never add it on an ordinary computer.

## Thresholds

Use these thresholds to label each metric. LCP, CLS, and INP thresholds come from Google's [Core Web Vitals guidance](https://web.dev/articles/vitals), which judges them on field data at the 75th percentile; a lab run is only an estimate. TBT thresholds come from [Lighthouse scoring](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time) and are stricter on desktop. TTI no longer counts toward the score but is still in the JSON; treat it as informational.

| Metric | Pass | Warn | Fail |
|---|---|---|---|
| LCP | less than or equal to 2.5 s | 2.5 s to 4.0 s | greater than 4.0 s |
| CLS | less than or equal to 0.1 | 0.1 to 0.25 | greater than 0.25 |
| INP | less than or equal to 200 ms | 200 ms to 500 ms | greater than 500 ms |
| TBT (mobile) | less than or equal to 200 ms | 200 ms to 600 ms | greater than 600 ms |
| TBT (desktop) | less than or equal to 150 ms | 150 ms to 350 ms | greater than 350 ms |
| TTI | less than or equal to 3.8 s | 3.8 s to 7.3 s | greater than 7.3 s |
| Performance score | 90 to 100 | 50 to 89 | 0 to 49 |

## Output format

```
Lighthouse audit: <url>
Reports: ./lighthouse-desktop-<ts>.json and ./lighthouse-mobile-<ts>.json

Desktop
- Performance score: 92 [pass]
- LCP: 1.8 s [pass]
- CLS: 0.04 [pass]
- INP: n/a (needs a timespan run or field data)
- TBT: 120 ms [pass]
- TTI: 2.6 s [pass]

Mobile
- Performance score: 58 [warn]
- LCP: 3.9 s [warn]
- CLS: 0.18 [warn]
- INP: n/a (needs a timespan run or field data)
- TBT: 780 ms [fail]
- TTI: 6.9 s [warn]

Top failures (mobile)
1. TBT 780 ms [fail]. Likely culprit: long main-thread script work.
2. LCP 3.9 s [warn]. Likely culprit: large hero image or render-blocking CSS.
3. CLS 0.18 [warn]. Likely culprit: images or banners without reserved space.
```

## Example

The user asks: "How fast is https://example.com?"

Steps taken:

1. Pick a timestamp. Example: `2026-04-17T120000`.
2. Announce: "Running Lighthouse desktop and mobile against https://example.com. Reports will be saved to ./lighthouse-desktop-2026-04-17T120000.json and ./lighthouse-mobile-2026-04-17T120000.json."
3. Run:

```bash
npx --yes lighthouse@13.9.1 "https://example.com" \
  --preset=desktop \
  --output=json \
  --output-path=./lighthouse-desktop-2026-04-17T120000.json \
  --chrome-flags="--headless=new" \
  --quiet
```

4. Run:

```bash
npx --yes lighthouse@13.9.1 "https://example.com" \
  --form-factor=mobile \
  --output=json \
  --output-path=./lighthouse-mobile-2026-04-17T120000.json \
  --chrome-flags="--headless=new" \
  --quiet
```

5. Read both JSON files. Pull `audits.<id>.numericValue` for each metric and `categories.performance.score`. Apply the thresholds table above.
6. Print the table and the top three failures by distance from the pass threshold on mobile.
7. Offer a prioritized fix list from the mobile report. The `vitals-diagnose` skill does this, if it is installed.

## Do not

- Do not invent URLs. If the user did not give one, ask.
- Do not run Lighthouse in a loop or as a cron. This skill runs once per invocation.
- Do not skip the mobile run. Mobile is where most real users are, and desktop alone hides most regressions.
- Do not use `lighthouse@latest`. Pin the version so results are reproducible. Scores and audit IDs from different Lighthouse versions are not directly comparable.
- Do not overwrite existing report files. Always include the timestamp in the output path.
- Do not pass `--preset=mobile`. It is not a valid Lighthouse preset. Mobile is the default form factor.
