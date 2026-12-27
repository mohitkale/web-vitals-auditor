# Library-specific bundle optimizations

Sizes here are rough and drift between releases. Quote the number from the analyzer output, never one from this file.

A lookup for the biggest bundle-size wins per library. Read this file from the `bundle-analyze` skill only when the analyzer identifies one of the listed packages as heavy in the output.

## Lodash

**Default size**: ~70 KB minified, more gzipped-dependent.

**Fix options**, best first:

1. Replace with `lodash-es` and use named imports. With a bundler that supports tree-shaking (Webpack 4+, Rollup, Vite, esbuild), this drops to per-function size.
2. Use `babel-plugin-lodash` to rewrite `import _ from 'lodash'` patterns to per-method imports automatically.
3. Replace common functions with native JS: `_.map` -> `Array.prototype.map`, `_.find` -> `Array.prototype.find`, `_.debounce` -> a 10-line local util.

**Anti-pattern to remove**: `import _ from 'lodash'` followed by `_.map(...)`. This imports the whole library.

## Moment.js

**Default size**: ~290 KB with all locales. Its maintainers call Moment [a legacy project in maintenance mode](https://momentjs.com/docs/).

**Fix options**, best first:

1. Replace with `date-fns`. 13 KB for common operations. Tree-shakes.
2. Replace with `dayjs`. ~7 KB core, similar API to moment for easy migration.
3. Replace with `Intl.DateTimeFormat` and `Intl.RelativeTimeFormat` for simple cases. Zero runtime cost.

**If you must keep moment**: use `moment-locales-webpack-plugin` to strip unused locales. Savings are typically 200 KB.

## Material UI (MUI)

Modern bundlers [already tree-shake top-level MUI imports](https://mui.com/material-ui/guides/minimizing-bundle-size/) in production builds, so barrel imports from `@mui/material` do not make the shipped bundle bigger. They do slow down the development server, most of all with `@mui/icons-material`.

**Fix options**:

1. If the project still uses `@material-ui/core` (v4), migrate to a current `@mui/material` release.
2. For slow development builds, use path imports: `import Button from '@mui/material/Button'`. The `npx @mui/codemod@latest v5.0.0/path-imports <path>` codemod rewrites existing code.
3. If MUI is still large in production, look for a CommonJS build or a disabled minifier before blaming the imports.

## React Icons

**Default size**: can balloon to 500 KB+ if imported carelessly.

**Fix**: always import from the per-pack entry, not the root.

```js
import { FiHome } from 'react-icons/fi'    // good: 1 icon
import { FiHome } from 'react-icons'       // bad: all icons
```

## Chart.js

**Default size**: ~180 KB.

**Fix options**:

1. Use Chart.js v3+ and the tree-shakable imports: register only the controllers, elements, scales, and plugins the app uses.
2. Replace with `lightweight-charts` (80 KB) for financial charts, or `apexcharts` for general charts.

## D3

**Default size**: all of d3 is ~270 KB.

**Fix**: import only the modules used. `d3-scale`, `d3-selection`, `d3-transition` etc. are separate npm packages.

```js
import { scaleLinear } from 'd3-scale'
import { select } from 'd3-selection'
```

## Polyfills (core-js, @babel/polyfill)

`@babel/polyfill` is deprecated. Use `core-js` directly.

**Fix**: configure `browserslist` properly so Babel and Autoprefixer generate output for the real target browsers. The default `> 0.5%, last 2 versions, not dead` pulls in polyfills for browsers no one uses.

A realistic modern target is Baseline Widely Available, which is also the default for Vite 7 and later (`build.target: 'baseline-widely-available'`). Check the site's own analytics before dropping browsers.

## AWS SDK (aws-sdk v2)

**Default size**: ~1 MB. Version 2 has [reached end of support](https://www.npmjs.com/package/aws-sdk) and gets no more updates. Avoid it in frontend code entirely.

**Fix**: migrate to AWS SDK v3. Per-service imports: `@aws-sdk/client-s3` is ~60 KB. Only pull the operations used.

If the SDK is in frontend code at all, consider whether it should move to a backend call instead. Frontend is rarely the right place for AWS SDK.

## Firebase

Firebase SDKs (pre v9) ship ~400 KB.

**Fix**: upgrade to a current release and use the modular API (introduced in v9). The `firebase/compat` imports do not tree-shake. Tree-shakes per feature. Typical app drops to ~80 KB.

## React Router

Minor sizes but worth knowing:

- Rarely worth acting on. Split routes with lazy loading instead of replacing the router.

## Large CSS-in-JS runtimes

- `styled-components` v5: ~12 KB.
- `emotion` (`@emotion/styled`): ~8 KB.
- Both acceptable; neither dominates.

**If the bundle has a CSS-in-JS library but the app is mostly static CSS**: remove the library. This is a common accidental carry-over from starter templates.

## Translation / i18n libraries

- `i18next`: ~40 KB core. Tree-shakes.
- `react-intl`: ~30 KB core. Uses Intl.

**Common mistake**: shipping translation JSON for all languages in the main bundle. Load them async per route.

## Rich text editors

- `Draft.js`: ~210 KB.
- `Slate`: ~30 KB (much smaller than Draft).
- `TipTap` + ProseMirror: ~130 KB.

If the editor is only used on one page, ensure it is code-split. Route-level split is the first fix.

## Framework-specific tips

### Next.js

- Next.js 16 [builds with Turbopack by default](https://nextjs.org/docs/app/guides/upgrading/version-16). A custom `webpack` config makes `next build` fail unless you pass `--webpack` or move the config to `turbopack`.
- On 16.1 or later, run `npx next analyze`. Use `ANALYZE=true` with `@next/bundle-analyzer` only for Webpack builds.
- Use `next/dynamic` to lazy-load Client Components that are not needed at first. Add `{ ssr: false }` only for components that need browser APIs: it [is an error in Server Components](https://nextjs.org/docs/app/guides/lazy-loading) and removes the content from the initial HTML.
- Keep content in Server Components. Their own code is not sent to the browser; the Client Components they render still are.
- For the LCP image, use `preload` on `<Image>`; `priority` is deprecated since version 16.

### Vite

- Vite 8 [bundles with Rolldown](https://vite.dev/guide/migration) instead of esbuild and Rollup. Options live under `build.rolldownOptions`; `build.rollupOptions` is now an alias.
- Control chunk splitting with [`build.rolldownOptions.output.codeSplitting`](https://vite.dev/guide/build). On Vite 7 and older, use `build.rollupOptions.output.manualChunks`.
- `rollup-plugin-visualizer` 7 supports both Rollup and Rolldown and needs Node 22.
- `build.chunkSizeWarningLimit` already defaults to 500 kB, measured before compression. Raising it hides the warning; it does not fix the chunk.

### Webpack

- `webpack-bundle-analyzer` shows parsed and gzipped sizes per module.
- Webpack 5 only splits async chunks by default. Set `optimization.splitChunks.chunks: 'all'` to share code between initial chunks too.
- Mark side-effect-free packages with [`"sideEffects": false`](https://webpack.js.org/guides/tree-shaking/), and list CSS files as exceptions. It drops whole modules, which `usedExports` cannot.
- Confirm `mode: 'production'` is set. Without it there is no minification.

## What "large" means in context

Not every big library is a problem. Consider these before acting:

- The library runs only on one route and is code-split. Not in the main bundle. Fine.
- The library is part of a build-time or server-only path. Not in the browser bundle at all. Fine.
- The library replaces custom code that would be the same size or larger. Fine.

Only act when the library is in the main bundle, runs in every page load, and is realistic to replace or subset.
