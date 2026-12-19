**STATUS: FIXED** — `createHighlightBadgeHtml` (`packages/ui/src/components/Editor/formattingUtils.ts`) separates the badge with non-breaking spaces (`\u00A0-\u00A0`), which Chrome cannot collapse at block boundaries.

# Editor: Badge inserted at paragraph start loses the separator space

When a highlighted verse badge is inserted while the caret sits at offset 0
of a paragraph that already has text, Chrome merges/normalizes whitespace so
the trailing space of the inserted `" - "` separator disappears:

`<p><span class="editor-highlight-badge" data-color="white" contenteditable="false">3</span>&nbsp;-Existing text</p>`

Note the missing space between "-" and "Existing text". The same insertion
at the end of a paragraph (or in an empty paragraph) keeps `" - "` intact,
so the behavior is inconsistent depending on caret position.

## Steps to reproduce

1. Open the editor with `<p>Existing text</p>`.
2. Click at the very start of the paragraph (Home).
3. Insert a highlighted verse badge (e.g. verse 3).

## Expected

`<p><span …>3</span> - Existing text</p>` — the separator keeps its
trailing space regardless of where the insertion happens.

## Actual

`<p><span …>3</span>&nbsp;-Existing text</p>` — the space between "-" and
"Existing text" is swallowed by Chrome's whitespace normalization at the
block boundary (the same execCommand("insertHTML") path as ticket 006).

## Notes

Cosmetic only; content is not lost. Currently pinned (as documenting
current behavior) by the "inserts the badge at the start of existing text"
test in `packages/ui/e2e/specs/highlighted-verse.spec.ts`. A fix would
likely need to make the inserted separator whitespace-proof (e.g. insert
the badge and separator as nodes via the Range API, or use a
non-collapsing separator) when the caret sits at a block boundary; that
test's expectation will need updating alongside the fix.

Found while fixing tickets 006 and 002 (documented as a "related
observation" in ticket 006, but it is a distinct bug with its own fix).