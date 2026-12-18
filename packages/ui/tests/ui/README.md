# Editor UI tests (puppeteer-core + real browser)

Browser-based regression tests for the Editor component. They drive the **real**
component (mounted with a fake `BibleContext`) in system Chrome/Edge via
`puppeteer-core`, so browser-specific contenteditable quirks are caught —
something jsdom cannot model (e.g. `execCommand("insertHTML")` misplacing
`contenteditable="false"` nodes outside the caret's block).

## Run

```sh
yarn workspace notes-ui test:ui
```

This builds the harness bundle (`tests/ui/dist/bundle.js`, via
`tests/ui/webpack.config.mjs`) and runs `tests/ui/run.js`.

To use a specific browser, set `UI_TEST_CHROME_PATH`. Without it, well-known
Chrome/Edge/Chromium locations are probed (Windows/macOS/Linux).

## Layout

| File | Purpose |
|------|---------|
| `harness.tsx` | Mounts the real `<Editor>` inside a fake `BibleContext.Provider` (12 fake verses so the highlight dialog works) and exposes deterministic hooks on `window.harness` (caret placement, DOM inspection). |
| `index.html` | Static page that loads the bundle. Loaded via `file://` — no dev server needed. |
| `webpack.config.mjs` | Bundles the harness (ts-loader + the package's tsconfig). |
| `tsconfig.json` | Extends the package tsconfig; relaxes `rootDir` so the harness can live outside `src/`. |
| `run.js` | Puppeteer runner: scenarios, assertions, non-zero exit on failure. |

`tests/ui/dist/` is build output (covered by the repo-wide `dist/` gitignore
rule) and jest ignores this folder (`roots: ['src']`).

## Adding a scenario

1. If you need a new DOM hook, add it to `window.harness` in `harness.tsx`.
2. Add an `async function scenarioXxx(browser)` in `run.js` using `newPage()`
   (fresh page per scenario; pass a query string like `?initial=<p>x</p>` to
   control the starting editor content) and `check(name, condition)`.
3. Call it from the main block.
4. `yarn workspace notes-ui test:ui`

## Known browser quirk covered here

Chrome's `document.execCommand("insertHTML")` places inserted HTML containing
`contenteditable="false"` nodes **outside** the block that contains the caret
(e.g. `<p>d</p><span contenteditable="false">9</span>`) and strands the caret
at editor level, breaking Enter-key handling. `insertHtmlAtSelection`
(`src/components/Editor/formattingUtils.ts`) detects non-editable content and
routes it through the Range API (`range.insertNode`), which inserts at the exact
range position. Scenario 1/2 in `run.js` are the regression guard for this.