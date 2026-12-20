# Editor: Existing images cannot be dragged and dropped to another text section

## STATUS

FIXED

The editor now tracks existing image drags and inserts the moved image at
the Range position under the drop point, then synchronizes `onChange`.

## Summary

The editor supports dropping external image files from the operating system
or clipboard, and displays inserted images in the content. However, it does
not implement drag-and-drop repositioning for an existing `<img>` element
inside the editor.

Browser-native drag behavior may move or select the image, but the editor
does not handle `dragstart`, `dragover`, or `drop` for in-editor image
elements. Dropping over another section does not move the image or update
the saved HTML.

## Steps to reproduce

1. Insert an image into the editor.
2. Drag the image toward another paragraph or section.
3. Drop it in the desired location.

## Expected

The existing image moves to the drop position and `onChange` receives the
updated editor HTML.

## Actual

The image is not repositioned within the editor, or browser-native behavior
does not provide a consistent move.

## Location

- `packages/ui/src/components/Editor/Editor.tsx`
- `packages/ui/src/components/Editor/imageUtils.ts`
- `packages/ui/src/components/Editor/Editor.css`
- `packages/ui/e2e/specs/image.spec.ts`

## Proposed fix

Add an explicit drag state for existing image nodes, handle editor
drag-over/drop events, insert or move the image at the Range-based drop
position, prevent a second external-file insertion path, and synchronize
the resulting HTML.

Add a Playwright E2E test that inserts an image and drags/drops it between
two text sections, verifies its DOM position, and verifies the latest
`onChange` payload.
