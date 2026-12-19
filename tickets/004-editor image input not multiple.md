**STATUS: FIXED** — the image file input now has the `multiple` attribute, so several images can be inserted in one picker action.

# Editor: Image file input does not allow selecting multiple files at once

The toolbar image picker uses `<input type="file" accept="image/*">`
without the `multiple` attribute. Users can therefore only insert one image
per picker action, even though the editor's insertion logic
(`insertImages` in `packages/ui/src/components/Editor/imageUtils.ts`)
accepts a `FileList | File[]` and inserts images in order.

## Steps to reproduce

1. Click the image toolbar button.
2. Try to select more than one image in the file dialog (Ctrl/Shift-click).

## Expected

Multiple images can be selected in one action and are inserted in order
(the insertion code already supports this).

## Actual

The browser file dialog only allows a single file selection.

## Proposed fix

Add the `multiple` attribute to the file input in
`packages/ui/src/components/Editor/Editor.tsx` (the change handler already
passes the whole `FileList` to `handleInsertImages`).

Found while building the Playwright E2E suite (see
`packages/ui/e2e/specs/image.spec.ts`, one test marked `test.fail()`
referencing this ticket).