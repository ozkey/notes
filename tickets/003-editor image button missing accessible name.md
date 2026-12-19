**STATUS: FIXED** — the file input now carries `aria-label="Insert image"` (plus `title`), so the control appears in the accessibility tree as a named "Insert image" button.

# Editor: Image toolbar button has no accessible name

The image picker in the editor toolbar is implemented as a
`<label className="editor-toolbar-btn editor-file-btn">` wrapping a hidden
`<input type="file">`. In the accessibility tree (verified via Chromium's
accessibility snapshot in the Playwright E2E suite) this control appears as
an unnamed `button`, while every other toolbar button exposes an
`aria-label` ("Insert link", "Table tools", etc.).

## Impact

- Screen reader users hear an unlabeled button among the labeled toolbar
  buttons; the image insertion feature is undiscoverable for assistive
  technology.
- The control is inconsistent with all other toolbar controls.

## Steps to reproduce

1. Open any page with the editor toolbar.
2. Inspect the accessibility tree (e.g. Chromium snapshot / axe / Lighthouse).
3. Note the unnamed button between "Add highlighted verse" and "Table tools".

## Expected

The image picker exposes an accessible name, e.g. `aria-label="Insert image"`
on the label (or a visually hidden label element associated with the input).

Found while building the Playwright E2E suite (see
`packages/ui/e2e/specs/toolbar-layout.spec.ts`).