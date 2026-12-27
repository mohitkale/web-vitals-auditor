---
description: Check the local performance-audit toolchain. Reports Node and npm version, whether Lighthouse can run, whether Chrome or Chromium is installed and reachable, and which bundler config is present in cwd. Use before running a Lighthouse audit to confirm the environment is ready.
allowed-tools: Bash(node --version *) Bash(npm --version *) Bash(npx --version *) Bash(npx lighthouse --version *) Bash(chrome --version *) Bash(google-chrome --version *) Bash(chromium --version *) Read Glob
---

# Performance audit environment check

Run a fixed diagnostic of the local performance-audit toolchain.

## Steps

1. Node and npm:

```bash
node --version 2>&1
npm --version 2>&1
npx --version 2>&1
```

Require Node 22.19 or later for Lighthouse audits: Lighthouse 13 does not support older versions. If Node is older, say so and suggest the current LTS release. The static checks (`bundle-analyze` source greps, `image-audit`, `font-audit`) and reading an existing report still work without it.

2. Lighthouse (pinned to 13.9.1 by the plugin; this step only confirms npx can fetch it):

```bash
npx --yes lighthouse@13.9.1 --version 2>&1
```

This downloads the package on first run, so it may take 10 to 30 seconds. Report the printed version.

3. Chrome or Chromium (the Lighthouse CLI launches a Chrome that is already installed; it does not download one):

```bash
google-chrome --version 2>&1 || chrome --version 2>&1 || chromium --version 2>&1
```

If no system Chrome or Chromium is on `PATH`, check the usual install location too (on macOS, `/Applications/Google Chrome.app`). If there is none, report that Lighthouse cannot run until a supported Chrome/Chromium binary is installed or explicitly configured. Set `CHROME_PATH` to point Lighthouse at a specific binary.

4. Bundler configs in cwd (Read or Glob the following and report which ones exist):
   - `next.config.js`, `next.config.mjs`, `next.config.ts`
   - `vite.config.js`, `vite.config.ts`
   - `nuxt.config.js`, `nuxt.config.ts`
   - `webpack.config.js`, `webpack.config.cjs`, `webpack.config.ts`
   - `rollup.config.js`, `rollup.config.mjs`, `rolldown.config.js`, `rolldown.config.ts`
   - `astro.config.mjs`

5. Performance budget or CI config in cwd:
   - `performance-budget.json`
   - `lighthouserc.json`, `lighthouserc.js`, `.lighthouserc.json`

## Output format

```
Performance audit environment
-----------------------------
Node:             v24.18.1 (Lighthouse needs 22.19 or later)
npm:              11.6.2
Lighthouse:       13.9.1 (cached by npx)
Chrome:           system Chrome found (or "not found, audits cannot run")
Bundler:          Next.js (next.config.mjs)
Budget:           performance-budget.json present

Next steps: environment looks healthy. Try:
- /web-vitals-auditor:lighthouse-audit <url>
- /web-vitals-auditor:bundle-analyze ./.next
- /web-vitals-auditor:image-audit ./src
```

If something is missing, print the exact error line and a one-line fix hint.

## Do not

- Do not run a full Lighthouse audit as part of doctor. That is the job of `lighthouse-audit`. Here we only confirm the tool can fetch.
- Do not print values from `.env` files or any secrets.
- Do not install or upgrade any tool. Report what is missing and the install command.
