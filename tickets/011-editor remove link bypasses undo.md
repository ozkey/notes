# Editor: Removing a link does not participate in the native undo stack

## STATUS

FIXED

Link removal now selects the anchor and tries `document.execCommand("unlink")`
before falling back to direct DOM unwrapping.

## Summary

`unwrapNodeUndoably` claims undoable behavior but directly moves the anchor's
children with `insertBefore`/`removeChild` and calls `normalize()`. It does
not select a range or create an editing command, so the browser does not
record the removal as a normal undoable edit.

This means pressing Undo after **Remove** may restore a different earlier
state or do nothing, depending on the browser and prior edits.

## Location

- `packages/ui/src/components/Editor/selectionUtils.ts`
- `packages/ui/src/components/Editor/linkUtils.ts`

## Proposed fix

Implement link removal through a DOM Range mutation or an editing command
that is recorded by the browser, or explicitly integrate the operation with
the editor's undo mechanism. Add an E2E test for remove-then-undo.
