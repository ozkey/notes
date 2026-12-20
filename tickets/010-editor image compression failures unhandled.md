# Editor: Corrupt or unsupported image uploads fail without user feedback

## STATUS

FIXED

Image insertion now catches compression/decode failures per file, warns, and
continues processing the remaining files.

## Summary

`handleInsertImages` awaits `insertImages`, but `insertImages` calls
`compressToWebPSmall` without an error boundary. `compressToWebPSmall`
depends on `loadImage` and canvas conversion, and `loadImage` rejects for
decode failures.

`handleInsertImages` is called with `void`, so a rejection is left
unhandled. The editor does not display an error or skip the bad file.

## Steps to reproduce

1. Set a file input to a corrupt file with an `image/*` MIME type.
2. Select it in the image picker or drop/paste it into the editor.
3. Observe the console and editor state.

## Impact

- Unhandled promise rejection.
- A multi-image selection can stop before later valid images are processed.
- Users receive no indication that an upload failed.

## Location

- `packages/ui/src/components/Editor/imageUtils.ts`
- `packages/ui/src/components/Editor/Editor.tsx`

## Proposed fix

Wrap image loading/compression per file in error handling, continue
processing remaining files, and return/report failures to the caller.
