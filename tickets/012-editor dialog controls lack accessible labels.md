# Editor: Dialog form controls do not expose stable accessible names

## STATUS

FIXED

The Link, Bible, and Highlight dialogs now expose dialog roles, named titles,
named link fields, and Escape-key dismissal.

## Summary

The link and Bible dialogs use placeholder text and wrapping labels for some
controls, but no dialog role or accessible title. The link URL/text inputs
have placeholders only, and the highlight dialog relies on overlay state
without a close control or explicit dialog semantics.

This makes the dialogs harder to identify and navigate with assistive
technology, and screen readers cannot reliably associate the URL/text fields
with labels.

## Location

- `packages/ui/src/components/Editor/dialogs.tsx`

## Proposed fix

Add `<label>` elements or `aria-label`/`aria-labelledby` attributes, use
`role="dialog"` and `aria-modal="true"`, and support Escape plus focus
management for open/close transitions.
