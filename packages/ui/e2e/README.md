# Editor E2E tests (Playwright)

End-to-end tests for the Editor component, run with Playwright against a
standalone fixture harness.

## Structure

```
e2e/
├── playwright.config.ts        # Playwright configuration (auto-starts the fixture server)
├── tsconfig.json               # TS config for the fixture + specs
├── fixture/
│   ├── fixture.tsx             # Standalone page that mounts <Editor /> with a controlled BibleContext
│   ├── index.html              # HTML template for the fixture
│   └── webpack.config.mjs      # Dev server config for the fixture (port 3100)
├── helpers/
│   └── editor.ts               # Shared locators and helpers (openEditor, toolbarButton, ...)
└── specs/
    ├── undo.spec.ts
    ├── redo.spec.ts
    ├── bold.spec.ts
    ├── italic.spec.ts
    ├── underline.spec.ts
    ├── strikethrough.spec.ts
    ├── ordered-list.spec.ts
    ├── unordered-list.spec.ts
    ├── indent.spec.ts
    ├── outdent.spec.ts
    ├── heading-select.spec.ts  # H1/H2/H3/paragraph/quote/info/warning/error/code
    ├── insert-link.spec.ts
    ├── bible-link.spec.ts
    ├── highlighted-verse.spec.ts
    ├── image.spec.ts           # toolbar image button (file picker)
    ├── image-context-menu.spec.ts
    ├── image-resize.spec.ts
    ├── table.spec.ts
    ├── source-mode.spec.ts
    ├── link-context-menu.spec.ts
    └── toolbar-layout.spec.ts  # verifies the documented toolbar order
```

Each spec file covers one editor button/control. The fixture page accepts query
parameters used by the tests:

- `?mode=bible` — mounts the editor with a Bible tab (Matthew chapter 1, verses 1–10)
- `?value=<html>` — initial editor content
- `?articles=a,b` — article ids offered in the Bible dialog

## Running

```bash
# one-time setup from packages/ui
yarn add -D @playwright/test
yarn playwright install chromium

# run all E2E tests (starts the fixture dev server automatically)
yarn test:e2e

# interactive UI mode / headed debugging
yarn test:e2e:ui
yarn test:e2e --headed

# view the HTML report after a run
yarn playwright show-report e2e/playwright-report
```

## Notes

- Tests run in Chromium only by default; add more projects in
  `playwright.config.ts` if cross-browser coverage is needed.
- Image paste (`onPaste`) and drag-and-drop (`onDrop`) image insertion are not
  covered yet — simulating clipboard files / DataTransfer drops headlessly is
  flaky; tracked separately if needed.
- The fixture uses a fake Bible text (Matthew 1:1–10) and a fixed book list,
  so verse/book related tests are deterministic.
- **The fixture must keep `<Editor />` fully controlled** (`value` state is
  updated on every `onChange`). The Editor re-syncs its DOM from the `value`
  prop whenever it loses focus; a stale/uncontrolled `value` prop silently
  wipes the editor content on blur. Keep `fixture.tsx` in sync if this changes.

## Current status

`yarn test:e2e` → **88 passed** (Chromium), including two tests marked
`test.fail()` that document known editor bugs. They fail *as expected* and
will flip the suite red once the bugs are fixed (remove the `test.fail()`
annotation then):

| Ticket | Bug | Test |
| --- | --- | --- |
| `tickets/002-editor link remove deletes text.md` | Link context menu "Remove" deletes the link text along with the link | `specs/link-context-menu.spec.ts` |
| `tickets/003-editor image button missing accessible name.md` | Image toolbar button has no accessible name | `specs/toolbar-layout.spec.ts` (asserted as a gap) |
| `tickets/004-editor image input not multiple.md` | Image file input lacks `multiple` (single file per picker action) | `specs/image.spec.ts` |
| `tickets/005-editor delete table does nothing.md` | "Delete Table" menu action is a no-op | `specs/table.spec.ts` |