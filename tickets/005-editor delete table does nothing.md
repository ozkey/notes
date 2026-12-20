**STATUS: FIXED** — `deleteTable` (`packages/ui/src/components/Editor/tableUtils.ts`) now removes the live table via `removeNodeUndoably` instead of mutating a detached draft clone, and syncs the editor afterwards.

# Editor: "Delete Table" table menu action does nothing

The table tools menu offers a "Delete Table" button, but clicking it never
removes the table from the editor.

## Steps to reproduce

1. Insert a table via the Table tools menu ("Insert Table").
2. Put the caret in any cell.
3. Open the Table tools menu and click "Delete Table".

## Expected

The table is removed from the editor content.

## Actual

The table remains unchanged. (Other table actions — Add Row, Delete Row,
Add Column, Delete Column — work correctly.)

## Root cause (for the implementer)

`deleteTable` in `packages/ui/src/components/Editor/tableUtils.ts` routes
through `withCurrentCell`, which clones the table and mutates the clone via
`replaceElementUndoably` (`selectionUtils.ts`):

- The callback receives the detached draft clone and calls `table.remove()`.
  `Element.remove()` on a node with no parent is a no-op, so the draft is
  never modified.
- `replaceElementUndoably` compares `draft.outerHTML === before`, sees no
  change, and returns `null` without touching the live table.
- `deleteTable` then skips `syncFromEditor()` and the UI never changes.

Suggested fix: handle whole-table deletion explicitly (e.g. replace the live
table with nothing / merge its content into the editor via the undoable
insert path) instead of relying on mutating a detached clone, or make
`replaceElementUndoably` support a "remove the element" mutation result.

Found while building the Playwright E2E suite (see
`packages/ui/e2e/specs/table.spec.ts`, test marked `test.fail()` referencing
this ticket).