// Utilities for content formatting (headings, alerts, blocks, etc.)

import { findParentTag } from "./utils";

/**
 * Executes a document command on the editor
 * Note: Some commands still use execCommand as there's no perfect modern replacement
 * for all rich text editing operations. These will continue to work in browsers.
 * @param editorRef - Reference to the editor element
 * @param command - The command name
 * @param syncFromEditor - Callback to sync content after the command
 * @param valueArg - Optional argument for the command
 */
export const runExec = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  command: string,
  syncFromEditor: () => void,
  valueArg?: string,
) => {
  if (!editorRef.current) return;
  editorRef.current.focus();
  
  try {
    document.execCommand(command, false, valueArg);
  } catch (e) {
    console.warn(`Command "${command}" failed:`, e);
  }
  
  syncFromEditor();
};

/**
 * Executes formatBlock command for heading/block style changes
 * @param editorRef - Reference to the editor element
 * @param blockTag - The block tag (h1, h2, h3, p, pre, blockquote, etc.)
 * @param syncFromEditor - Callback to sync content after the command
 */
export const runFormatBlock = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  blockTag: string,
  syncFromEditor: () => void,
) => {
  runExec(editorRef, "formatBlock", syncFromEditor, blockTag);
};

/**
 * Applies an alert variant (info, warning, error) or quote style to a blockquote
 * Adds appropriate CSS class for styling
 * @param editorRef - Reference to the editor element
 * @param variant - The alert variant type
 * @param syncFromEditor - Callback to sync content after changes
 */
export const applyAlertVariant = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  variant: "quote" | "info" | "warning" | "error",
  syncFromEditor: () => void,
) => {
  runFormatBlock(editorRef, "blockquote", syncFromEditor);
  const selection = window.getSelection();
  const anchorNode = selection?.anchorNode || null;
  if (!editorRef.current) return;
  const blockquote = findParentTag(
    anchorNode,
    editorRef.current,
    "BLOCKQUOTE",
  );
  if (!blockquote) return;
  blockquote.className = variant === "quote" ? "" : `editor-alert-${variant}`;
  syncFromEditor();
};

/**
 * Inserts HTML at the current selection and positions cursor at end
 * Uses modern Range API instead of deprecated execCommand
 * @param editorRef - Reference to the editor element
 * @param html - The HTML string to insert
 * @param syncFromEditor - Callback to sync content after insertion
 */
export const insertHtmlAtSelection = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  html: string,
  syncFromEditor: () => void,
  preferredRange: Range | null = null,
  options: { caretAfter?: boolean } = {},
) => {
  if (!editorRef.current) return;
  const CARET_MARKER_ID = "editor-caret-marker";
  const markerHtml = options.caretAfter
    ? `<span id="${CARET_MARKER_ID}"></span>`
    : "";
  editorRef.current.focus();

  const isRangeInEditor = (range: Range) =>
    editorRef.current?.contains(range.commonAncestorContainer) ?? false;

  const selection = window.getSelection();
  let range: Range | null = null;

  if (preferredRange && isRangeInEditor(preferredRange)) {
    range = preferredRange.cloneRange();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }

  if (!range && selection && selection.rangeCount > 0) {
    const currentRange = selection.getRangeAt(0);
    if (isRangeInEditor(currentRange)) {
      range = currentRange;
    }
  }

  if (!range) {
    // No usable selection, append to end of editor
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    while (tempDiv.firstChild) {
      editorRef.current.appendChild(tempDiv.firstChild);
    }
  } else {
    // Chrome quirk (verified with puppeteer): execCommand("insertHTML") places
    // content containing contenteditable="false" nodes OUTSIDE the block that
    // contains the caret (e.g. `<p>d</p><span contenteditable="false">9</span>`)
    // and leaves the caret at editor level, which breaks Enter-key handling.
    // The Range API inserts at the exact range position instead, so route
    // non-editable content through the Range path.
    const hasNonEditableContent =
      /contenteditable\s*=\s*["']?false/i.test(html);

    let insertedWithExec = false;
    if (!hasNonEditableContent) {
      try {
        insertedWithExec = document.execCommand(
          "insertHTML",
          false,
          html + markerHtml,
        );
      } catch (e) {
        console.warn("insertHTML command failed:", e);
      }
    }

    if (!insertedWithExec) {
      // Insert at current selection using Range API
      range.deleteContents();

      // Create document fragment from HTML string. The caret marker is part of
      // the fragment here too, so caret handling is identical for both paths.
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = html + markerHtml;
      const fragment = document.createDocumentFragment();
      while (tempDiv.firstChild) {
        fragment.appendChild(tempDiv.firstChild);
      }

      // Insert the fragment
      range.insertNode(fragment);
    }

    // Browsers can leave the caret before a trailing non-editable node, so
    // put it explicitly after the inserted content using a temporary marker.
    const marker = markerHtml
      ? editorRef.current.querySelector(`#${CARET_MARKER_ID}`)
      : null;
    if (marker && selection) {
      const caret = document.createRange();
      caret.setStartAfter(marker);
      caret.collapse(true);
      marker.remove();
      selection.removeAllRanges();
      selection.addRange(caret);
    } else if (!insertedWithExec && selection) {
      // No caret marker requested: make sure the caret sits at the end of the
      // inserted content.
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }

  syncFromEditor();
};

/**
 * Maps highlight color names to CSS background colors
 * @param color - The highlight color name
 * @returns CSS color value
 */
export const getColorForHighlight = (color: string): string => {
  const colorMap: Record<string, string> = {
    green: "#C8E6C9",
    blue: "#BBDEFB",
    pink: "#F8BBD0",
    red: "#FFCDD2",
    orange: "#FFE0B2",
    purple: "#E1BEE7",
  };
  return colorMap[color] || "#FFFFFF";
};

/**
 * Creates HTML for a verse highlight badge
 * @param verseNumber - The verse number to display
 * @param color - The highlight color
 * @returns HTML string for the badge
 */
export const createHighlightBadgeHtml = (
  verseNumber: number,
  color: string,
): string => {
  return `<span class="editor-highlight-badge" data-color="${color}" contenteditable="false">${verseNumber}</span> - `;
};
