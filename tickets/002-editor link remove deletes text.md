**STATUS: FIXED** — `removeLink` now unwraps the anchor via the new `unwrapNodeUndoably` helper (`packages/ui/src/components/Editor/selectionUtils.ts`, `linkUtils.ts`), keeping the link text as plain text.

# Editor: Link context menu "Remove" deletes the link text along with the link

Clicking a link in the editor opens the link context menu. The "Remove"
button is expected to unwrap the anchor, keeping the link text as plain
text (standard rich-text behavior). Instead it deletes the entire anchor
including its text content, causing data loss.

## Steps to reproduce

1. Open the editor with content containing a link, e.g.
   `<p><a href="https://example.com">example link</a></p>`
2. Click the link to open the context menu.
3. Click "Remove".

## Expected

The anchor is removed and the text "example link" remains as plain text.

## Actual

The editor content becomes empty (`<p></p>`) — the link text is destroyed.

## Root cause (for the implementer)

`removeLink` in `packages/ui/src/components/Editor/linkUtils.ts` calls
`removeNodeUndoably` (in `selectionUtils.ts`), which selects the whole
anchor node and calls `range.deleteContents()`. That deletes the node's
text content too. Unwrapping should preserve the text, e.g. replace the
anchor with its child text nodes (or use `extractContents`/`surroundContents`
semantics) instead of deleting the node.

Found while building the Playwright E2E suite (see
`packages/ui/e2e/specs/link-context-menu.spec.ts`, test marked
`test.fail()` referencing this ticket).