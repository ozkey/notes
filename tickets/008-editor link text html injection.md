# Editor: Link dialog inserts unescaped HTML from link text

## STATUS

FIXED

`submitLink` now rejects unsafe protocols and escapes both the href and
display text before constructing HTML.

## Summary

The regular link dialog builds an HTML fragment by string concatenation.
`submitLink` escapes only double quotes in `href` and link text. HTML in the
link text is therefore parsed as markup when the link is inserted.

Example link text:

```text
<img src=x onerror="...">
```

The dialog stores the text in `linkText`; `submitLink` replaces only `"` and
inserts the resulting string with `insertHtmlAtSelection`. This can execute
event-handler or other active markup in the editor.

## Impact

- Stored note HTML can contain injected elements and event handlers.
- The inserted content may execute in the host application context.
- Editing and later source serialization preserve the injection.

## Location

- `packages/ui/src/components/Editor/linkUtils.ts`
- `packages/ui/src/components/Editor/Editor.tsx`

## Proposed fix

Use `escapeHtml` for both URL attribute values and display text before
constructing HTML, or insert a DOM `<a>` node with `textContent` and
`setAttribute`. Validate or normalize supported URL schemes before creating
the link.
