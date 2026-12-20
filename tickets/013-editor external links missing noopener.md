# Editor: External links opened from the context menu should use noopener

## STATUS

FIXED

External `_blank` opens now use the `noopener,noreferrer` window feature and
`target="_blank"` links include matching `rel` attributes.

## Summary

`openLink` opens HTTP(S) links with `window.open(href, "_blank")` but does
not provide `noopener` or `noreferrer`. In browsers that do not implicitly
apply noopener, the new page can retain a `window.opener` reference.

## Location

- `packages/ui/src/components/Editor/linkUtils.ts`

## Proposed fix

Open with `window.open(href, "_blank", "noopener,noreferrer")`, or return
from `openLink` and use an anchor/DOM method that sets `rel="noopener
noreferrer"` on `_blank` links. Add a test covering the resulting
window/opener behavior where supported.
