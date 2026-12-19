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
 * Tag names that are treated as block-level when looking for content that
 * escaped to the editor root during an execCommand("insertHTML") call.
 */
const BLOCK_LEVEL_TAGS = new Set([
  "P",
  "DIV",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
  "PRE",
  "UL",
  "OL",
  "LI",
  "TABLE",
  "THEAD",
  "TBODY",
  "TFOOT",
  "TR",
  "TD",
  "TH",
  "FIGURE",
  "FIGCAPTION",
  "HR",
  "ADDRESS",
  "SECTION",
  "HEADER",
  "FOOTER",
  "MAIN",
  "ARTICLE",
  "ASIDE",
  "NAV",
  "FIELDSET",
  "FORM",
  "DL",
  "DT",
  "DD",
]);

const isBlockLevelNode = (node: Node): boolean =>
  node.nodeType === Node.ELEMENT_NODE &&
  BLOCK_LEVEL_TAGS.has((node as Element).tagName);

/**
 * Finds the top-level block (direct child of the editor) that contains the
 * range's start position, or null when the caret sits directly on the editor.
 */
const findCaretBlock = (
  editor: HTMLElement,
  range: Range,
): HTMLElement | null => {
  const start: Node | null = range.startContainer;
  if (!start || start === editor) return null;
  let node: Node | null = start;
  while (node && node.parentNode !== editor) {
    node = node.parentNode;
  }
  return node as HTMLElement | null;
};

/**
 * Whether the caret sits at the very start of the block's text content
 * (i.e. before its first character).
 */
const isCaretAtBlockTextStart = (block: HTMLElement, range: Range): boolean => {
  const { startContainer, startOffset } = range;
  if (startContainer === block) return startOffset === 0;
  let textBefore = 0;
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (node === startContainer) return textBefore + startOffset === 0;
    textBefore += node.textContent?.length ?? 0;
  }
  return false;
};

/**
 * Chrome's execCommand("insertHTML") pushes content containing
 * contenteditable="false" nodes out of the enclosing block when the caret
 * sits at a block boundary, leaving stray inline nodes/text as direct
 * children of the editor (and visually on the wrong line). Move any such
 * escaped nodes back into the block that contained the caret, at the
 * caret's position.
 */
const reparentEscapedInlineNodes = (
  editor: HTMLElement,
  topLevelBefore: Set<Node>,
  caretBlock: HTMLElement | null,
  insertAtBlockStart: boolean,
) => {
  if (!caretBlock || !caretBlock.isConnected) return;
  const escaped = Array.from(editor.childNodes).filter(
    (node) => !topLevelBefore.has(node) && !isBlockLevelNode(node),
  );
  if (escaped.length === 0) return;
  if (insertAtBlockStart) {
    const firstChild = caretBlock.firstChild;
    for (const node of escaped) {
      caretBlock.insertBefore(node, firstChild);
    }
  } else {
    for (const node of escaped) {
      caretBlock.appendChild(node);
    }
  }
};

/**
 * Id used for the temporary caret-marker span that insertHtmlAtSelection
 * injects to position the cursor after non-editable content.
 */
export const CARET_MARKER_ID = "editor-caret-marker";

/**
 * Whether a node is a non-block-level element that should not sit directly
 * under the editor root (e.g. an escaped highlight badge).
 */
const isStrayRootNode = (node: Node): boolean =>
  node.nodeType === Node.TEXT_NODE
    ? (node.textContent ?? "").trim() !== ""
    : node.nodeType === Node.ELEMENT_NODE && !isBlockLevelNode(node);

/**
 * Normalizes stray content that escaped to the editor root.
 *
 * Chrome's native undo/redo replays raw DOM mutations recorded from
 * execCommand("insertHTML"), bypassing the JS repair performed right after
 * the command (see insertHtmlAtSelection / reparentEscapedInlineNodes).
 * Native Redo therefore re-inserts contenteditable="false" nodes as root-level
 * siblings of the enclosing block, plus the temporary caret-marker span that
 * was part of the same insertHTML payload (ticket 006). This function keeps
 * the editor root clean regardless of what produced the mutation:
 *  - removes any caret-marker span that resurfaced
 *  - moves runs of stray inline content back into the preceding block
 *    (or the first block when nothing precedes it)
 */
export const normalizeEditorRoot = (editor: HTMLElement): void => {
  // Native redo replays the whole insertHTML payload including the temporary
  // caret marker; drop any marker that reappeared.
  editor
    .querySelectorAll(`#${CARET_MARKER_ID}`)
    .forEach((marker) => marker.remove());

  const children = Array.from(editor.childNodes);
  const firstBlock = children.find(isBlockLevelNode) as HTMLElement | undefined;

  let lastBlock: HTMLElement | null = null;
  let run: Node[] = [];

  const flushRun = () => {
    if (run.length === 0) return;
    // Stray content that precedes every block belongs at the start of the
    // first block; content after a block is appended to that block.
    const prepend = lastBlock === null;
    const target = lastBlock ?? firstBlock ?? null;
    if (target) {
      const fragment = document.createDocumentFragment();
      for (const node of run) fragment.appendChild(node);
      if (prepend) target.insertBefore(fragment, target.firstChild);
      else target.appendChild(fragment);
    } else {
      // No block to host the content: wrap it in a fresh paragraph.
      const paragraph = document.createElement("p");
      for (const node of run) paragraph.appendChild(node);
      editor.appendChild(paragraph);
    }
    run = [];
  };

  for (const node of children) {
    if (isBlockLevelNode(node)) {
      flushRun();
      lastBlock = node as HTMLElement;
    } else if (isStrayRootNode(node)) {
      run.push(node);
    }
    // Whitespace-only text and comment nodes are left where they are.
  }
  flushRun();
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
    const editor = editorRef.current;
    // Capture the caret context before execCommand mutates the DOM so that
    // any content Chrome pushes out of the caret's block can be moved back.
    const topLevelBefore = new Set<Node>(Array.from(editor.childNodes));
    const caretBlock = findCaretBlock(editor, range);
    const insertAtBlockStart = caretBlock
      ? isCaretAtBlockTextStart(caretBlock, range)
      : false;

    let insertedWithExec = false;
    try {
      insertedWithExec = document.execCommand(
        "insertHTML",
        false,
        html + markerHtml,
      );
    } catch (e) {
      console.warn("insertHTML command failed:", e);
    }

    if (insertedWithExec) {
      reparentEscapedInlineNodes(
        editor,
        topLevelBefore,
        caretBlock,
        insertAtBlockStart,
      );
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
    }

    if (!insertedWithExec) {
      // Insert at current selection using Range API
      range.deleteContents();

      // Create document fragment from HTML string
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = html;
      const fragment = document.createDocumentFragment();
      while (tempDiv.firstChild) {
        fragment.appendChild(tempDiv.firstChild);
      }

      // Insert the fragment
      range.insertNode(fragment);

      // Move cursor to end of inserted content
      range.collapse(false);
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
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
 * The separator uses non-breaking spaces so Chrome's insertHTML whitespace
 * normalization cannot swallow the spaces around the dash at block
 * boundaries (ticket 007).
 * @param verseNumber - The verse number to display
 * @param color - The highlight color
 * @returns HTML string for the badge
 */
export const createHighlightBadgeHtml = (
  verseNumber: number,
  color: string,
): string => {
  return `<span class="editor-highlight-badge" data-color="${color}" contenteditable="false">${verseNumber}</span>\u00A0-\u00A0`;
};
