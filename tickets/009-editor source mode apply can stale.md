# Editor: Applying source HTML can be reverted by external value synchronization

## STATUS

FIXED

The editor now retains the latest emitted HTML in
`pendingExternalHtmlRef` until the controlled `value` prop echoes it back,
preventing stale prop synchronization from reverting an applied source edit.

## Summary

When source mode is applied, `emitContent(sourceDraft)` updates local
`content` and calls `onChange(sourceDraft)`, then `setSourceMode(false)`.
The external-value synchronization effect runs whenever `isEditing`,
`sourceMode`, or `value` changes and writes `value` back into the editor
when not editing and not in source mode.

The parent may not synchronously apply `onChange` before that effect runs.
In that window, the visual editor can revert to the old `value` prop.

## Location

- `packages/ui/src/components/Editor/Editor.tsx`
- `packages/ui/src/components/StudyPanel/NotesPanel/NotesAndEditorPanel.tsx`

## Steps to investigate

1. Mount `Editor` with a controlled `value` prop.
2. Enter source mode and apply content different from the current prop.
3. Delay the parent `onChange` state update or use React concurrent rendering.
4. Observe whether the visual editor briefly or permanently reverts.

## Proposed fix

Use a single pending-prop synchronization guard or track a dirty emitted
value until it matches `value`. Do not write the old prop into the DOM
after an `onChange` payload is emitted.
