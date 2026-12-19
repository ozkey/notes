**STATUS: FIXED** — a MutationObserver on the editor (`packages/ui/src/components/Editor/Editor.tsx`) reapplies root normalization (`normalizeEditorRoot` in `packages/ui/src/components/Editor/formattingUtils.ts`) after native undo/redo replays raw insertHTML mutations.

# Editor: Redo re-inserts highlighted verse badge outside the paragraph (and leaves a caret-marker span behind)

After inserting a highlighted verse badge, Undo removes it cleanly, but
Redo re-inserts it in the broken position described by ticket 001 — as a
root-level sibling of the paragraph instead of inline inside it — and
also leaves a stray empty `<span id="editor-caret-marker">` in the editor
DOM.

## Steps to reproduce

1. Open the editor and type "Hello".
2. Insert a highlighted verse badge (e.g. verse 3).
3. Click Undo — content is `<p>Hello</p>` (correct).
4. Click Redo.

## Expected

Redo re-applies the insertion exactly as the original insert produced it:
`<p>Hello<span class="editor-highlight-badge" data-color="white" contenteditable="false">3</span> - </p>`

## Actual

`<p>Hello</p><span class="editor-highlight-badge" data-color="white" contenteditable="false">3</span> - <span id="editor-caret-marker"></span>`

The badge escapes outside the paragraph (ticket 001's problem 1 resurfaces
via Redo), and an empty caret-marker span is left in the DOM. If the note
is saved with this content, the marker span persists in the stored HTML.

## Root cause (for the implementer)

`insertHtmlAtSelection` in
`packages/ui/src/components/Editor/formattingUtils.ts` inserts via
`document.execCommand("insertHTML")`. In Chrome this pushes
`contenteditable="false"` content out of the enclosing block when the caret
sits at a block boundary. The ticket 001 fix normalizes this after the
fact (`reparentEscapedInlineNodes` in the same file), but native
undo/redo replays recorded DOM mutations directly, bypassing that JS
repair: Undo restores the pre-insert state cleanly, while Redo re-applies
the raw mutation (escaped badge + marker span) with no normalization.
The marker span is part of the same `insertHTML` payload and is only
removed by JS after the command runs, so Redo replays its insertion too.

This predates the ticket 001 fix (confirmed by stashing the fix and
reproducing against the original code), so it is not a regression.

## Related observation (cosmetic, same insertion path)

When the caret sits at offset 0 of a paragraph and a badge is inserted,
Chrome merges/normalizes whitespace so the trailing space of the inserted
" - " separator disappears (`<p><span …>3</span>&nbsp;-Existing text</p>`,
note the missing space between "-" and "Existing"), while the same
insertion at the end of a paragraph keeps " - " intact. Pinned by the
"inserts the badge at the start of existing text" test in
`packages/ui/e2e/specs/highlighted-verse.spec.ts`.

Found while fixing ticket 001 and adding its Playwright E2E coverage.