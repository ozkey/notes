# Editor Component — Bugs & Improvement Tasks

Review date: 2026-12-17
Scope: `packages/ui/src/components/Editor/*`

> **Status (bugs #1–#10): FIXED** — typecheck clean (`tsc --noEmit`), all 357 jest tests
> pass, webpack production build compiles. See the "Fix pass notes" section at the bottom
> for triage corrections (e.g. #9 was verified correct and only needed documentation).

## 🔴 Bugs (likely broken behavior)

### 1. HTML injection / escaping gaps in generated markup ✅ FIXED
- `linkUtils.ts` `submitLink`: only escapes `"` (`href.replace(/"/g, "&quot;")`). Link text or URL containing `<`, `>`, or a quote-bearing attribute can break markup or inject HTML. Use the existing `escapeHtml` from `utils.ts` for both href and text.
- `imageUtils.ts` `insertImages`: builds `<img>` markup with only quote-escaping on `alt`/`data-original-format`; a filename with `<` corrupts the DOM. Escape fully.
- `utils.ts` `escapeHtml` exists but is unused in these paths — inconsistency.

### 2. `window.open` without `noopener` ✅ FIXED
- `linkUtils.ts` `openLink`: `window.open(href, "_blank")` exposes `window.opener` to the opened page (reverse tabnabbing). Use `window.open(href, "_blank", "noopener")`.
- Same issue for inserted anchors: `submitLink` adds `target="_blank"` but no `rel="noopener noreferrer"`.

### 3. Stale DOM node references in state → silent no-ops ✅ FIXED
- `linkMenu.anchor`, `imageMenu.image`, `editingLinkAnchor`, `editingBibleAnchor` store live DOM nodes in React state. Any `innerHTML` re-sync (the value/content effects replace the whole DOM) detaches them; subsequent operations fail silently (e.g. "Edit Link" saves nothing, Backspace-delete guard `editor.contains(imageMenu.image)` becomes false and image can no longer be deleted).
- Fix: store a serialized path (you already have `serializeRange`/`deserializeRange`) or a token attribute, and re-resolve the node on action.

### 4. Potential content loss on blur ✅ FIXED
- The `[value, isEditing, sourceMode]` effect re-runs when `isEditing` flips to `false` on blur. If the parent hasn't round-tripped the latest `onChange` yet, it can overwrite `editor.innerHTML` with the stale `value` prop, wiping the last edits. Guard by comparing against the latest editor content, or only sync when `value` actually changed identity.

### 5. `BibleContext` assumed present ✅ FIXED
- `Editor.tsx` destructures `tabs[currentTab]` with no null guard; if the provider is missing (or `currentTab` is out of range), `currentTabState.mode` throws. Also `getAllVersesInChapter` can push `NaN` verse numbers into the HighlightDialog when `v.verse` is non-numeric.

### 6. Table menu actions can silently do nothing ✅ FIXED
- `tableUtils.ts` menu buttons in `menus.tsx`/`Editor.tsx` don't `preventDefault` on `mousedown`, so clicking them can move focus/selection out of the contenteditable; `withCurrentCell` then finds no cell and silently returns. Toolbar rows prevent default, the table menu doesn't — inconsistent.
- `withCurrentCell`'s return type is effectively `HTMLTableElement | undefined` but declared `void`; callers do `if (result) syncFromEditor()`. Type it properly or make all callers consistent.
- `deleteTableColumn` only checks `table.rows[0].cells.length <= 1`; ragged tables bypass the last-column protection.
- `deleteTable` removes the table without inserting a trailing `<p>`/caret restoration — caret can end up detached.

### 7. Context menus / overlays never dismiss ✅ FIXED
- `linkMenu`, `imageMenu`, `showTableMenu` have no outside-click / Escape / scroll dismissal. They position with viewport coordinates (`getBoundingClientRect`) and go stale on scroll.
- Table menu is only closed by re-toggling its own button.

### 8. `headingChoice` select is never synced to the cursor ✅ FIXED
- The select keeps the last chosen value; moving the caret into an `<h2>` or blockquote doesn't update it, so the UI lies about the current block. Derive it in `updateTagBreadcrumb` (or a similar selection effect).

### 9. `getSavedRange` liveness check is suspicious ✅ VERIFIED CORRECT (documented, not changed)
- `Editor.tsx`: the condition `saved.startContainer !== editor || !savedPathRef.current || savedPathRef.current.start.path.length === 0` looks inverted relative to its comment ("innerHTML replacement collapses live ranges onto the editor root") — it treats ranges collapsed onto the root as *live*, which is exactly the case you want to rebuild. Verify and likely simplify.

### 10. Unused imports / dead code (build noise, hides real problems) ✅ FIXED
- `Editor.tsx` imports unused: `withSelectedNode`, `replaceNodeWithTextUndoably`, `removeNodeUndoably`, `createBibleBookmarkHtml`, `withCurrentCell`, `setImageLayoutStyles`, `setImageAlignmentStyles`.
- `tableUtils.ts` imports `replaceElementUndoably` fine, but `withCurrentCell` has unreachable-ish flow; `selectionUtils.ts` has duplicated fallback logic in three nearly identical functions.
- `lastFileSyncDate` prop is accepted but explicitly ignored — either implement the refresh trigger or remove it from the public API.
- Enable `noUnusedLocals` in tsconfig to catch this class of issue.

### 24. Highlight badge inserted *outside* the caret's `<p>` (Chrome execCommand quirk) ✅ FIXED
- Reported by user: inserting a highlight badge with the caret inside a `<p>` produced `<p>d</p><span class="editor-highlight-badge" contenteditable="false">9</span>` — the badge became a sibling of the paragraph and Enter-key handling broke.
- Root cause (verified empirically in real Chrome, see `packages/ui/tests/ui/`): `document.execCommand("insertHTML")` places inserted HTML containing `contenteditable="false"` nodes **outside** the block containing the caret and strands the caret at editor level. Plain spans/text insert correctly; the Range API (`range.insertNode`) inserts the same markup correctly inline.
- Fix: `insertHtmlAtSelection` (`formattingUtils.ts`) now detects non-editable content (`/contenteditable\s*=\s*["']?false/i`) and routes it through the Range API path instead of execCommand; the caret-marker logic was unified so `caretAfter` works identically for both paths.
- Regression coverage: jest test updated (`formattingUtils.test.ts` now asserts execCommand is *not* used for badge content and that editable content still uses it) + new real-browser UI tests (`packages/ui/tests/ui/`, run with `yarn workspace notes-ui test:ui`) covering badge placement, Enter-after-badge structure, and plain-typing regression.

## 🟡 Performance

### 11. `onChange` fires on every keystroke, unconditionally
- `emitContent` always calls `onChange` even when content is unchanged; parent re-renders + re-serializes (potentially multi-MB strings containing base64 images) per keypress. Debounce/coalesce and compare before emitting.

### 12. `onInput` does a lot of DOM work per keystroke
- `ensureParagraphStructure()` + `updateTagBreadcrumb()` + `syncFromEditor()` on every input event. `syncFromEditor` reads full `innerHTML` of a potentially huge document each time. Throttle; skip breadcrumb work when it won't change.

### 13. Highlight effects recompute every render
- `highlights.map(...).join(",")` as an effect dep and `getAllVersesInChapter()` run every render; memoize with `useMemo`.

### 14. Image resize sets inline styles directly during drag
- The mousemove handler mutates the DOM and calls `updateResizeOverlay` per move without rAF throttling; also there is no way to reset a resized image back to CSS-driven sizing (inline `width` can never be cleared).

## 🟢 Architecture / DX improvements

### 15. Sanitize pasted HTML
- `onPaste` only handles files; pasted rich text brings in arbitrary tags/classes/inline styles from the clipboard. Consider a paste sanitizer (allowlist) — also protects stored content from junk.

### 16. Unify controlled/uncontrolled state
- Three sources of truth (`value` prop, `content` state, `sourceDraft`) with two effects writing `innerHTML`. Pick one controlled path or a documented uncontrolled mode; the current dual-effect sync is a footgun.

### 17. Editor-specific state persisted into saved content
- Highlight badges (`data-color`, `contenteditable="false"` spans) and resize widths are serialized into the document HTML. Consider semantic tokens (e.g. `data-highlight="green"` → CSS variables) and stripping editor-only artifacts on save.

### 18. Accessibility
- contenteditable div has no `role="textbox"`/`aria-multiline`, no focus ring management; dialogs are divs, not focus-trapped (Escape key missing, focus not moved into dialog, no focus restore on close); the floating menus have no keyboard support.

### 19. Bible dialog UX
- Submit button is enabled even with invalid input (validation silently no-ops in `handleSubmitBibleBookmark`); disable the button or show an error. Also two "actions" sections render awkwardly stacked in `BibleDialog`.

### 20. `canOpenLinkHref` hardening
- Doesn't block protocol-relative URLs (`//evil.com`) or control characters inside the scheme (`java\tscript:`). Normalize (strip control chars) before matching.

### 21. Image compression policy
- Fixed `image/webp` @ 0.7, max 1200px, with silent fallback to the *original file* (can be larger than the compressed version). Consider SVG handling (canvas rasterizes SVGs oddly), preserving transparency, and skipping recompression when the result would be bigger.

### 22. Tests
- ~~No test files in the folder.~~ **Corrected during the fix pass:** tests DO exist, in `packages/ui/src/__tests__/` (`tableUtils.test.ts`, `selectionUtils.test.ts`, `linkUtils.test.ts`, `editorUtils.test.ts`, `imageUtils.test.ts`, `formattingUtils.test.ts` — 357 tests total). They live outside the component folder by repo convention. Several of the bugs above were caught/confirmed by updating these tests (e.g. the `window.open` call-shape assertions for #2).

### 23. `any` types
- `(state: any)`, `(previous: any)`, `bibleData as any` across imageUtils/Editor. Type `ResizeOverlayState`/menu setters properly (types already exist in `types.ts`).

## Suggested priority

1. #1, #2, #20 (security) 
2. #3, #4, #5 (data-loss class bugs)
3. #6, #7, #8 (broken UX)
4. #10, #23 (hygiene)
5. #11–#14 (perf) then the rest.

---

## Fix pass notes (bugs #1–#10, completed)

Verification: `npx tsc --noEmit` clean · `npx jest` 358/358 pass · `webpack --mode production` compiles (only pre-existing bundle-size warnings) · `yarn workspace notes-ui test:ui` 9/9 checks pass in real Chrome.

### What changed
- **#1** `linkUtils.submitLink` and `imageUtils.insertImages` now escape href/text/alt/type via `escapeHtml` from `utils.ts` instead of hand-rolling `"`-only escaping.
- **#2** `openLink` calls `window.open(href, "_blank", "noopener,noreferrer")`; inserted new-tab anchors get `rel="noopener noreferrer"` (and have it removed when editing back to same-tab).
- **#3** Menu/anchor state is now path-based: `LinkMenuState.path` / `ImageMenuState.path` (`number[]`, child-index paths from the new exported `elementPath`/`nodeFromPath` in `selectionUtils.ts`). `Editor.tsx` re-resolves via `resolvePathElement`/`pathOfElement` at action time. All consumers updated (click handlers, context menus, resize overlay/drag, Backspace-delete guard, link/bible edit anchors).
- **#4** Value-sync effect only adopts `value` when it actually changed (`lastValueRef`); changes arriving while focused are deferred (`pendingExternalValueRef`) and adopted on blur instead of clobbering user edits.
- **#5** `tabs?.[currentTab]` optional-chained everywhere; `getAllVersesInChapter` coerces chapter comparison with `Number()` and filters/sorts `NaN` verse numbers before they reach `HighlightDialog`.
- **#6** Table menu buttons `preventDefault` on mousedown (selection preserved); `withCurrentCell` typed as returning `HTMLTableElement | null`; `deleteTableColumn` guards on the widest row (ragged tables); `deleteTable` rewritten — it previously called `table.remove()` inside a `replaceElementUndoably` mutation, which runs on a detached clone, so the removal was a silent no-op. It now removes via `withSelectedNode` + `execCommand("insertHTML", "<p><br></p>")` with a direct range-manipulation fallback, restoring a caret/trailing paragraph.
- **#7** New dismissal effect: outside pointer-down, Escape, and scroll close floating menus/overlays (toolbar presses pass through so toggles keep working).
- **#8** `syncHeadingChoiceFromCaret` derives the block-style select value from the caret (called from `updateTagBreadcrumb`; reset to `"p"` on blur).
- **#9** **Not a bug** — verified the liveness condition is correct: a range is treated as live iff the editor still contains it and it wasn't collapsed onto the root by an innerHTML re-sync; otherwise it is rebuilt from the serialized path. Rewrote `getSavedRange` with explicit `detached`/`collapsedOntoRoot` variables and comments so the intent is self-documenting (behavior preserved).
- **#10** Removed the 7 unused imports from `Editor.tsx`; documented that `lastFileSyncDate` is intentionally ignored (reacting to file-sync timestamps would re-sync content underneath the user). `noUnusedLocals` not yet enabled (would need a repo-wide sweep — see #23).
- **Tests:** `src/__tests__/linkUtils.test.ts` updated for the new `window.open` call shape and `rel="noopener noreferrer"` output (the two failing assertions were cascading via unrestored spies).

### Still open
Items #11–#23 (perf, architecture/DX) remain; #22 was corrected above. Bug #24 (badge outside `<p>`) was found after the fix pass and is fixed, with a new permanent puppeteer-based UI test suite in `packages/ui/tests/ui/` (`yarn workspace notes-ui test:ui`).
