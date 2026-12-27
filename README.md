# Web Vitals Auditor

Ship a faster site with a clear answer to one question: **what should we fix first?**

Web Vitals Auditor is a [Claude Code](https://docs.anthropic.com/en/docs/claude-code/getting-started) plugin for practical performance work. It runs a repeatable Lighthouse baseline, turns the result into a ranked fix list, and checks the common causes of slow pages: JavaScript bundles, images, and fonts.

It is designed for the moment after “the score dropped” and before a team spends a day chasing the wrong optimization.

## Try it in two minutes

In a terminal:

```bash
claude plugin marketplace add mohitkale/web-vitals-auditor
claude plugin install web-vitals-auditor@web-vitals-auditor-marketplace
```

Then start Claude Code and audit a page:

```text
/web-vitals-auditor:lighthouse-audit https://example.com
```

You need Node.js 22.19 or later and Chrome. More ways to install are [below](#install).

> This is a Claude Code plugin, not a browser extension and not a Claude.ai chat attachment. It runs on the developer machine where Claude Code can inspect the project and, when you ask, run an audit.

## The outcome

After one focused pass, you have:

- Desktop and mobile Lighthouse JSON reports you can keep with the work.
- A prioritized explanation of LCP, CLS, and TBT findings, plus INP when the report has it.
- Static checks for bundle bloat, image delivery, and font loading.
- A sensible starting performance budget for CI.

```mermaid
flowchart LR
    A["Production URL or static build"] --> B["Lighthouse\ndesktop + mobile"]
    B --> C["Core Web Vitals\nranked by impact"]
    A --> D["Bundle, image, and\nfont checks"]
    C --> E["Smallest high-value\nfixes first"]
    D --> E
    E --> F["Re-run audit and\nprotect with a budget"]
```

## When it pays off

Use it before a release, after a performance regression, or when a page feels slow but the cause is unclear.

| If you see | Start here | What you get |
|---|---|---|
| A slow page or falling Lighthouse score | `lighthouse-audit` | Mobile and desktop baseline with saved evidence |
| A Lighthouse JSON report | `vitals-diagnose` | Ranked fixes tied to report audits |
| A pull request that should make a page faster | `compare-reports` | A before-and-after table that separates real changes from noise |
| A suspiciously large build | `bundle-analyze` | Duplicate and oversized dependency leads |
| LCP or CLS issues around media | `image-audit` | Missing dimensions, modern formats, lazy-loading, preload leads |
| Text flash or render blocking | `font-audit` | `font-display`, loading, weight, and format leads |

## Install

### Option 1: Install from the GitHub marketplace (recommended)

This makes the plugin available in future Claude Code sessions. From any terminal, run:

```bash
claude plugin marketplace add mohitkale/web-vitals-auditor
claude plugin install web-vitals-auditor@web-vitals-auditor-marketplace
```

Restart Claude Code, then enter `/plugin` to confirm it is enabled.

### Option 2: Use a downloaded ZIP for one session

Download the release asset, then point Claude Code at it. The same command works on macOS, Windows (PowerShell, Git Bash, or WSL), and Linux; change the path for your download folder.

```bash
claude --plugin-dir "/path/to/web-vitals-auditor-v1.3.0.zip"
```

For an unpacked source folder instead:

```bash
claude --plugin-dir "/path/to/web-vitals-auditor"
```

`--plugin-dir` loads the plugin for that session. It does not permanently install it. Use the marketplace route when you want automatic updates and a persistent install.

### Windows notes

- Install and run Claude Code in a supported shell. Anthropic documents Windows support through WSL or Git Bash.
- Use a quoted Windows path in PowerShell, for example: `claude --plugin-dir "C:\Users\you\Downloads\web-vitals-auditor-v1.3.0.zip"`.
- For local audits, Chrome or Chromium must be available to Lighthouse, and Node.js 22.19+ must be on `PATH`.

### macOS notes

- Use Terminal, iTerm, or another shell with Claude Code and Node.js 22.19+ available.
- Chrome or Chromium is required only when running a Lighthouse audit. The report-reading and static inspection skills can still help without it.

## Your first useful audit

Open Claude Code in the project you want to inspect and run:

```text
/web-vitals-auditor:doctor
/web-vitals-auditor:lighthouse-audit https://your-production-or-staging-url.example
```

Then turn the mobile report into a decision list:

```text
/web-vitals-auditor:vitals-diagnose ./lighthouse-mobile-YYYY-MM-DDTHHMMSS.json
```

The audit never crawls beyond the URL you provide. Run it against a production build or staging site, not a framework development server.

## What Claude does for you

| Command | Best for | Result |
|---|---|---|
| `/web-vitals-auditor:doctor` | Before the first audit | Confirms Node, Lighthouse, Chrome/Chromium, and framework markers |
| `/web-vitals-auditor:lighthouse-audit <url>` | A page-level baseline | One desktop and one mobile JSON report with an actionable summary |
| `/web-vitals-auditor:vitals-diagnose <report>` | Deciding what to fix | Evidence-led priority list from the Lighthouse report |
| `/web-vitals-auditor:compare-reports --before <reports> --after <reports>` | Proving a fix in a pull request | A Markdown table of what got better, worse, or did not clearly change |
| `/web-vitals-auditor:serve-audit <static-build-dir>` | A static production build | Serves a short-lived local preview, audits it, then stops it |
| `/web-vitals-auditor:bundle-analyze <build-dir>` | JavaScript bloat | Leads for duplicates, large packages, and tree-shaking misses |
| `/web-vitals-auditor:image-audit [source-dir]` | LCP and CLS image risks | File and line-level image delivery checks |
| `/web-vitals-auditor:font-audit [source-dir]` | Render blocking and font flashes | Font loading and unused-weight checks |
| `/web-vitals-auditor:budget-generate [site-type]` | Keeping a win | A mobile-first budget file that Lighthouse CI enforces |
| `/web-vitals-auditor:full-audit <url> [build-dir]` | Release readiness | One opt-in combined report; no source changes |

Two focused agents are also available when the task calls for a deeper read:

- `perf-forensics` traces a regression across a report, bundle output, images, fonts, and source.
- `vitals-interpreter` reads a Lighthouse JSON report without running commands.

## A real result

This is a run against [mohitkale.github.io](https://mohitkale.github.io/) on 27 December 2026:

| | Score | LCP | CLS | TBT | FCP |
|---|---|---|---|---|---|
| Desktop | 100 | 0.5 s | 0.002 | 0 ms | 0.5 s |
| Mobile | 100 | 1.8 s | 0.002 | 0 ms | 1.1 s |

The score is perfect, and the report still finds work worth doing: about 853 KiB of images could shrink with WebP or AVIF (an estimated 450 ms of mobile LCP), and six files have short cache lifetimes. These numbers were recorded with Lighthouse 12.8.2, the version cached on the test machine, not the 13.9.1 that the plugin now pins.

## Prove a fix in a pull request

Save 3 to 5 reports before your change and 3 to 5 after, then run:

```text
/web-vitals-auditor:compare-reports --before before-1.json before-2.json before-3.json --after after-1.json after-2.json after-3.json
```

You get Markdown to paste into the pull request. This one is real, shortened, and comes from six mobile runs of [mohitkale.github.io](https://mohitkale.github.io/) with **nothing changed** in between:

> **No clear change.**
>
> | Metric | Before | After | Change | Result |
> |---|---|---|---|---|
> | Performance score | 100 | 100 (98 to 100) | 0 | No clear change |
> | LCP | 1.1 s (1.1 s to 1.8 s) | 1.4 s (1.1 s to 1.8 s) | +252 ms | No clear change |
> | CLS | 0.002 (0.000 to 0.002) | 0.000 | -0.002 | No clear change |
> | TBT | 0 ms (0 ms to 12 ms) | 87 ms (0 ms to 148 ms) | +87 ms | No clear change |
> | FCP | 1.1 s | 1.1 s (1.1 s to 1.4 s) | -3 ms | No clear change |
> | Total transfer | 1,095 KiB | 1,095 KiB | 0 | No clear change |

LCP and TBT moved between runs even though the page was the same, so the report does not claim a change. A change counts as better or worse only when there are at least 3 runs per side and their ranges do not overlap.

## What a slow page looks like

An illustrative example:

```text
Mobile: performance 58 [warn]

1. TBT 780 ms [fail]
   Main cause: long main-thread script work.
   Next move: inspect the largest shipped modules with bundle-analyze.

2. LCP 3.9 s [warn]
   Main cause: the first-fold image is larger than needed and loads at low priority.
   Next move: ship a responsive AVIF/WebP source and set fetchpriority="high".

3. CLS 0.18 [warn]
   Main cause: image space is not reserved.
   Next move: add intrinsic width and height (or an aspect ratio).
```

This is lab data, not a substitute for field data. Lighthouse navigation runs commonly report INP as `n/a`; use CrUX or real-user monitoring to understand interaction responsiveness for actual visitors.

## Privacy and safety

- The plugin is local files: skills, commands, agents, and small Node.js hooks. It does not operate analytics, telemetry, or a plugin-owned backend.
- Startup hooks only look for framework and audit markers in the current working directory. They add a short local context note when they find one.
- Network activity happens only when you explicitly audit a URL or allow `npx` to fetch a pinned audit tool.
- It does not read `.env` values, modify application code, deploy, or run destructive build commands.

Read the full [privacy policy](PRIVACY.md).

## Supported setup

- Claude Code 2.1+ (the package was validated with Claude Code 2.1.114).
- Node.js 22.19+ and `npx` for Lighthouse and local static-server audits.
- A supported Chrome or Chromium installation for Lighthouse runs.
- Any framework is welcome. The automated hints recognize Next.js, Vite, Nuxt, Webpack, Lighthouse CI, and common static build folders.

## Release and updates

Each release is versioned in the plugin manifest and published as a GitHub release ZIP that Claude Code can load directly. The release checklist validates the manifest, marketplace catalog, hooks, and fixture behavior before a tag is created.

For development from a clone:

```bash
claude plugin validate .claude-plugin/plugin.json
claude plugin validate .claude-plugin/marketplace.json
node tests/run.js
```

## Limitations

- Lighthouse is a single lab run, so use repeated CI runs and field data before making business-level claims.
- `serve-audit` is for static output with an `index.html`; it deliberately does not pretend a Next.js `.next` directory is a static site.
- Bundle, image, and font checks are static inspections. They cannot see assets injected later by a CMS, CDN, or third-party script.

## License

MIT. See [LICENSE](LICENSE).
