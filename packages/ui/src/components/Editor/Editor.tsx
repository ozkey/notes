import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useContext,
} from "react";
import CodeIcon from "@mui/icons-material/Code";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import ImageIcon from "@mui/icons-material/Image";
import TableChartIcon from "@mui/icons-material/TableChart";
import EditLocationIcon from "@mui/icons-material/EditLocation";
import LinkIcon from "@mui/icons-material/Link";
import BibleContext from "../../contexts/BibleContext";
import { articleIdsMatch, normalizeArticleId } from "../../contexts/BibleContextUtils";

// Import types
import type {
  EditorProps,
  LinkMenuState,
  ImageMenuState,
  ResizeOverlayState,
  ActiveResizeState,
} from "./types";

// Import utilities
// Bug #10 fix: removed unused imports (escapeHtml, createBibleBookmarkHtml,
// findParentTag, withSelectedNode, replaceNodeWithTextUndoably,
// removeNodeUndoably, setImageLayoutStyles, setImageAlignmentStyles,
// withCurrentCell). Consider enabling noUnusedLocals in tsconfig to catch these.
import { getBibleBooks, parseBibleBookmarkHash } from "./utils";
import {
  elementPath,
  nodeFromPath,
  replaceElementUndoably,
  serializeRange,
  deserializeRange,
  type SerializedRange,
} from "./selectionUtils";
import {
  runExec,
  runFormatBlock,
  applyAlertVariant,
  insertHtmlAtSelection,
  getColorForHighlight,
  createHighlightBadgeHtml,
} from "./formattingUtils";
import {
  updateResizeOverlayFromImage,
  applyImageLayout,
  applyImageAlignment,
  removeImage as removeImageUtil,
  insertImages,
} from "./imageUtils";
import {
  submitLink,
  removeLink as removeLinkUtil,
  openLink,
  submitBibleBookmark,
} from "./linkUtils";
import {
  insertTable,
  addTableRow,
  deleteTableRow,
  addTableColumn,
  deleteTableColumn,
  deleteTable,
} from "./tableUtils";
import { buildToolbarButtons } from "./toolbarConfig";
import { LinkDialog, BibleDialog, HighlightDialog } from "./dialogs";
import { LinkContextMenu, ImageContextMenu, ImageResizeOverlay } from "./menus";

import "./Editor.css";

/**
 * The Editor component is a comprehensive rich text editor with support for:
 * - Text formatting (bold, italic, underline, strikethrough)
 * - Lists (ordered and unordered)
 * - Headings and block styles
 * - Links (regular and Bible bookmarks)
 * - Images (with resizing and alignment)
 * - Tables (with row/column operations)
 * - Source code editing
 * - Verse highlighting (Bible mode)
 *
 * The component is refactored into utility modules for better maintainability:
 * - types.ts: Type definitions
 * - utils.ts: General utilities (HTML, image processing, DOM)
 * - selectionUtils.ts: Selection and undo/redo management
 * - formattingUtils.ts: Content formatting (headings, blocks)
 * - imageUtils.ts: Image handling and resizing
 * - linkUtils.ts: Link and Bible bookmark operations
 * - tableUtils.ts: Table operations
 * - toolbarConfig.ts: Toolbar button configuration
 * - dialogs.tsx: Dialog sub-components
 * - menus.tsx: Context menu sub-components
 */
export default function Editor({
  value = "",
  // NOTE (bug #10): `lastFileSyncDate` is part of the public prop API but is
  // intentionally ignored here. Reacting to file-sync timestamps would re-sync
  // editor content underneath the user; sync is driven by explicit value/content
  // changes only. Kept so existing callers don't break.
  lastFileSyncDate: _lastFileSyncDate,
  onChange,
}: EditorProps) {
  // ============================================================================
  // STATE MANAGEMENT
  // ============================================================================

  // Content state
  const [content, setContent] = useState(value || "");
  const [sourceMode, setSourceMode] = useState(false);
  const [sourceDraft, setSourceDraft] = useState(value || "");

  // Block formatting state
  const [headingChoice, setHeadingChoice] = useState("p");

  // Menu state
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [linkMenu, setLinkMenu] = useState<LinkMenuState | null>(null);
  const [imageMenu, setImageMenu] = useState<ImageMenuState | null>(null);
  const [resizeOverlay, setResizeOverlay] = useState<ResizeOverlayState | null>(
    null,
  );

  // Editor focus state
  const [isEditing, setIsEditing] = useState(false);

  // Link dialog state
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [linkOpenNewTab, setLinkOpenNewTab] = useState(false);
  // Bug #3 fix: edit anchors are tracked by child-index path, not live node
  const [editingLinkPath, setEditingLinkPath] = useState<number[] | null>(
    null,
  );

  // Bible bookmark dialog state
  const [showBibleDialog, setShowBibleDialog] = useState(false);
  const [bibleBook, setBibleBook] = useState("");
  const [bibleChapter, setBibleChapter] = useState("1");
  const [bibleVerse, setBibleVerse] = useState("");
  const [selectedArticleId, setSelectedArticleId] = useState("");
  const [editingBiblePath, setEditingBiblePath] = useState<number[] | null>(
    null,
  );

  // Highlight dialog state
  const [showHighlightDialog, setShowHighlightDialog] = useState(false);

  // Tag breadcrumb state
  const [tagBreadcrumb, setTagBreadcrumb] = useState<string[]>([]);

  // ============================================================================
  // REFS - Persistent references across renders
  // ============================================================================

  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const savedPathRef = useRef<SerializedRange | null>(null);
  const activeResizeRef = useRef<ActiveResizeState | null>(null);
  // Bug #4 fix: track the last `value` prop we saw so the sync effect only
  // adopts genuine external changes (see the value-sync effect below).
  const lastValueRef = useRef(value || "");
  const pendingExternalValueRef = useRef<string | null>(null);

  /**
   * Bug #3 fix: menu/anchor state now stores child-index paths (plain numbers)
   * instead of live DOM nodes. Every innerHTML re-sync of the editor detaches
   * previously-stored nodes, which made menu actions silently no-op. Paths
   * survive DOM re-creation and are re-resolved against the current DOM at
   * action time via elementPath/nodeFromPath in selectionUtils.
   */
  const resolvePathElement = <T extends HTMLElement,>(
    path: number[],
  ): T | null => {
    const editor = editorRef.current;
    if (!editor || path.length === 0) return null;
    const node = nodeFromPath(editor, path);
    return node && node !== editor && editor.contains(node)
      ? (node as T)
      : null;
  };

  const pathOfElement = (node: Element | null): number[] => {
    const editor = editorRef.current;
    if (!editor || !node || node === editor) return [];
    return elementPath(editor, node) ?? [];
  };

  const closeFloatingMenus = useCallback(() => {
    setLinkMenu(null);
    setImageMenu(null);
    setResizeOverlay(null);
    setShowTableMenu(false);
  }, []);

  /**
   * Bug #8 fix: keep the block-style <select> in sync with the caret so it
   * reflects the block the user is actually editing (it previously stayed at
   * whatever was last chosen, ignoring the caret).
   */
  const syncHeadingChoiceFromCaret = () => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) return;
    const anchorNode = selection.anchorNode;
    if (!anchorNode) return;
    let element: HTMLElement | null =
      anchorNode.nodeType === Node.TEXT_NODE
        ? anchorNode.parentElement
        : (anchorNode as HTMLElement);
    let choice = "p";
    while (element && element !== editor) {
      const tag = element.tagName?.toLowerCase();
      if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "pre") {
        choice = tag === "pre" ? "code" : tag;
        break;
      }
      if (tag === "blockquote") {
        const match = element.className.match(/editor-alert-(\w+)/);
        choice = match ? match[1] : "quote";
        break;
      }
      element = element.parentElement;
    }
    setHeadingChoice((previous) => (previous === choice ? previous : choice));
  };

  /**
   * Updates the tag breadcrumb based on current cursor position
   */
  const updateTagBreadcrumb = () => {
    const selection = window.getSelection();
    if (!selection || !editorRef.current) {
      setTagBreadcrumb([]);
      return;
    }

    const node = selection.anchorNode;
    if (!node) {
      setTagBreadcrumb([]);
      return;
    }

    const tags: string[] = [];
    let current: Node | null = node.nodeType === 3 ? node.parentNode : node;

    while (current && current !== editorRef.current) {
      if (current.nodeType === 1) {
        const element = current as HTMLElement;
        const tagName = element.tagName.toLowerCase();
        if (tagName !== "div" || element.className) {
          tags.unshift(tagName);
        }
      }
      current = current.parentNode;
    }

    setTagBreadcrumb(tags);
    // Bug #8 fix: keep the block-style select in sync with the caret
    syncHeadingChoiceFromCaret();
  };

  // ============================================================================
  // BIBLE CONTEXT
  // ============================================================================

  const bibleContext = useContext(BibleContext);
  const { tabs, currentTab, articles } = bibleContext;
  // Bug #5 fix: tabs[currentTab] can be undefined (stale index after tabs are
  // closed elsewhere), which used to crash the component. Optional-chain it.
  const currentTabState = tabs?.[currentTab];

  // Get highlights for the current Bible chapter
  const highlights =
    currentTabState?.mode === "bible"
      ? bibleContext.getHighlights(
          currentTabState.selectedBook,
          currentTabState.chapterNumber,
        )
      : [];

  /**
   * Retrieves all verse numbers in the current chapter
   * Used for verse selection dialogs
   */
  const getAllVersesInChapter = (): number[] => {
    if (
      currentTabState?.mode !== "bible" ||
      !currentTabState.selectedBook ||
      !bibleContext.bibleText
    ) {
      return [];
    }
    const bibleData = bibleContext.bibleText as any;
    const book = bibleData.books?.find(
      (b: any) => b.name === currentTabState.selectedBook,
    );
    const chapter = book?.chapters?.find(
      (c: any) =>
        Number(c.chapter) === Number(currentTabState.chapterNumber),
    );
    if (!chapter || !chapter.verses) return [];
    // Bug #5 fix: a malformed verse string produced NaN verse numbers that were
    // passed straight into the highlight dialog. Filter and sort them.
    return chapter.verses
      .map((v: any) => parseInt(v.verse, 10))
      .filter((verseNumber: number) => Number.isFinite(verseNumber))
      .sort((a: number, b: number) => a - b);
  };

  const highlightsByVerse = new Map(highlights.map((h) => [h.verse, h.color]));
  const allVerses = getAllVersesInChapter();

  // ============================================================================
  // CORE CONTENT MANAGEMENT
  // ============================================================================

  /**
   * Emits content changes to the parent component
   */
  const emitContent = (nextHtml: string) => {
    setContent((prev) => (prev === nextHtml ? prev : nextHtml));
    onChange?.(nextHtml);
  };

  /**
   * Syncs content from editor to state
   * Called after any editor modification
   */
  const syncFromEditor = () => {
    const html = editorRef.current?.innerHTML || "";
    emitContent(html);
  };

  const isEditorHtmlEffectivelyEmpty = (html: string) => {
    const normalized = html
      .toLowerCase()
      .replace(/&nbsp;/g, "")
      .replace(/\u200b/g, "")
      .replace(/\s+/g, "");
    return (
      normalized === "" ||
      normalized === "<br>" ||
      normalized === "<p><br></p>" ||
      normalized === "<p></p>"
    );
  };

  const moveCaretToParagraphStart = (paragraph: HTMLParagraphElement) => {
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const ensureParagraphStructure = () => {
    const editor = editorRef.current;
    if (!editor) return;

    if (isEditorHtmlEffectivelyEmpty(editor.innerHTML)) {
      editor.innerHTML = "<p><br></p>";
      const paragraph = editor.querySelector("p");
      if (paragraph instanceof HTMLParagraphElement) {
        moveCaretToParagraphStart(paragraph);
      }
      return;
    }

    const topLevelDivs = Array.from(editor.children).filter(
      (element): element is HTMLDivElement => element instanceof HTMLDivElement,
    );

    topLevelDivs.forEach((div) => {
      const paragraph = document.createElement("p");
      paragraph.innerHTML = div.innerHTML || "<br>";
      div.replaceWith(paragraph);
    });
  };

  // ============================================================================
  // SELECTION MANAGEMENT
  // ============================================================================

  /**
   * Saves the current text selection for later restoration
   * Called on input changes to preserve cursor position
   */
  const saveSelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !editorRef.current) return;
    const range = selection.getRangeAt(0);
    if (!editorRef.current.contains(range.commonAncestorContainer)) return;
    savedRangeRef.current = range.cloneRange();
    savedPathRef.current = serializeRange(editorRef.current, range);
  };

  /**
   * Returns the most usable saved Range for the editor.
   *
   * Bug #9: the original liveness condition was correct but very hard to read,
   * so this is the same logic expressed explicitly:
   *  - A saved Range goes stale when an innerHTML re-sync detached the nodes it
   *    points into (editor.contains(...) is false), or when it was collapsed
   *    onto the editor root by that re-sync.
   *  - Stale Ranges are rebuilt from the serialized child-index path.
   */
  const getSavedRange = (): Range | null => {
    const editor = editorRef.current;
    const saved = savedRangeRef.current;
    const path = savedPathRef.current;
    if (!editor) return saved;
    if (!saved) return path ? deserializeRange(editor, path) : null;

    const detached = !editor.contains(saved.commonAncestorContainer);
    const collapsedOntoRoot =
      saved.startContainer === editor && (path?.start.path.length ?? 0) > 0;

    if (!detached && !collapsedOntoRoot) return saved;
    if (!path) return saved; // detached, but no path recorded; best effort

    const rebuilt = deserializeRange(editor, path);
    savedRangeRef.current = rebuilt;
    return rebuilt;
  };

  /**
   * Restores a previously saved text selection
   */
  const restoreSelection = () => {
    const selection = window.getSelection();
    const range = getSavedRange();
    if (!selection || !range) return;
    selection.removeAllRanges();
    selection.addRange(range);
  };

  /**
   * Focuses the editor and restores previous selection
   */
  const focusEditor = () => {
    editorRef.current?.focus();
    restoreSelection();
  };

  // ============================================================================
  // WRAPPER FUNCTIONS - Bind utilities to component state
  // ============================================================================

  /**
   * Wrapper for replaceElementUndoably that includes all required refs
   */
  const replaceElement = <T extends HTMLElement>(
    element: T,
    mutate: (draft: T) => void,
  ): T | null => {
    return replaceElementUndoably(element, editorRef, savedRangeRef, mutate);
  };

  /**
   * Wrapper for insertHtmlAtSelection that includes all required refs
   */
  const insertHtml = (html: string, options?: { caretAfter?: boolean }) => {
    insertHtmlAtSelection(
      editorRef,
      html,
      syncFromEditor,
      getSavedRange(),
      options,
    );
  };

  /**
   * Wrapper for runExec that includes required refs and callbacks
   */
  const execCommand = (command: string, valueArg?: string) => {
    runExec(editorRef, command, syncFromEditor, valueArg);
  };

  /**
   * Wrapper for image utility functions
   */
  const updateResizeOverlay = () => {
    const image = imageMenu
      ? resolvePathElement<HTMLImageElement>(imageMenu.path)
      : null;
    if (image) {
      updateResizeOverlayFromImage(image, setResizeOverlay);
    }
  };

  // ============================================================================
  // EFFECTS - Setup and cleanup
  // ============================================================================

  /**
   * Effect: Synchronize external value prop to editor content
   *
   * Bug #4 fix: the previous version wrote `value` into editor.innerHTML on
   * every isEditing/sourceMode flip. If the parent didn't echo onChange (or
   * normalized the value), blurring the editor re-ran this effect and clobbered
   * the user's edits with a stale prop. We now only adopt the prop when it
   * actually changed since the last time we saw it, and defer adoption while
   * the editor is focused so the caret isn't disturbed mid-typing.
   */
  useEffect(() => {
    const next = value || "";
    if (next === lastValueRef.current) return;
    lastValueRef.current = next;
    setSourceDraft(next);
    if (isEditing) {
      pendingExternalValueRef.current = next;
      return;
    }
    setContent((previous) => (previous === next ? previous : next));
  }, [value, isEditing]);

  // Bug #7 fix: floating menus/overlays previously stayed open until the user
  // re-toggled the triggering button, and kept stale viewport coordinates after
  // scrolling. Dismiss them on outside pointer-down, Escape, or scroll.
  // Toolbar presses are allowed through so toggle buttons keep working; the
  // handlers that open dialogs close the menus explicitly.
  useEffect(() => {
    if (!linkMenu && !imageMenu && !showTableMenu) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          ".editor-floating-menu, .editor-menu, .editor-image-resize-overlay, .editor-toolbar",
        )
      ) {
        return;
      }
      closeFloatingMenus();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeFloatingMenus();
    };
    const onScroll = () => closeFloatingMenus();

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [linkMenu, imageMenu, showTableMenu, closeFloatingMenus]);

  /**
   * Effect: Update editor DOM when content state changes
   * Used when switching between source and visual modes
   */
  useEffect(() => {
    if (
      !sourceMode &&
      editorRef.current &&
      editorRef.current.innerHTML !== content
    ) {
      editorRef.current.innerHTML = content;
    }
  }, [content, sourceMode]);



  /**
   * Effect: Track the selection while it is inside the editor so toolbar,
   * dialog and context-menu insertions always target the latest caret.
   */
  useEffect(() => {
    const onSelectionChange = () => {
      const editor = editorRef.current;
      if (!editor || document.activeElement !== editor) return;
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;
      const range = selection.getRangeAt(0);
      if (!editor.contains(range.commonAncestorContainer)) return;
      savedRangeRef.current = range.cloneRange();
      savedPathRef.current = serializeRange(editor, range);
    };
    document.addEventListener("selectionchange", onSelectionChange);
    return () =>
      document.removeEventListener("selectionchange", onSelectionChange);
  }, [sourceMode]);

  /**
   * Effect: Update highlight badge colors when Bible highlights change
   * Keeps verse badges in sync with external highlight state
   */
  useEffect(() => {
    if (!editorRef.current) return;

    const badges = editorRef.current.querySelectorAll(
      ".editor-highlight-badge",
    );
    let updated = false;

    badges.forEach((badge) => {
      const verseNumberText = badge.textContent || "";
      const verseNumber = parseInt(verseNumberText, 10);
      if (Number.isNaN(verseNumber)) return;

      const currentColor = badge.getAttribute("data-color") || "white";
      const newColor = highlightsByVerse.get(verseNumber) || "white";

      if (currentColor !== newColor) {
        badge.setAttribute("data-color", newColor);
        updated = true;
      }
    });

    if (updated) {
      syncFromEditor();
    }
  }, [highlights.map((h) => `${h.verse}-${h.color}`).join(",")]);

  /**
   * Effect: Update image resize overlay on scroll/resize
   * Keeps the overlay positioned correctly as page layout changes
   */
  useEffect(() => {
    if (!imageMenu) {
      setResizeOverlay(null);
      return;
    }

    updateResizeOverlay();
    const handleWindowChange = () => updateResizeOverlay();
    window.addEventListener("scroll", handleWindowChange, true);
    window.addEventListener("resize", handleWindowChange);
    return () => {
      window.removeEventListener("scroll", handleWindowChange, true);
      window.removeEventListener("resize", handleWindowChange);
    };
  }, [imageMenu]);

  /**
   * Effect: Handle image resizing with mouse drag
   * Updates image width as user drags the resize handle
   */
  useEffect(() => {
    const onMouseMove = (event: MouseEvent) => {
      if (!activeResizeRef.current || !imageMenu) return;
      const image = resolvePathElement<HTMLImageElement>(imageMenu.path);
      if (!image) return;
      const deltaX = event.clientX - activeResizeRef.current.startX;
      const nextWidth = Math.max(
        80,
        activeResizeRef.current.startWidth + deltaX,
      );
      image.style.width = `${Math.round(nextWidth)}px`;
      image.style.height = "auto";
      updateResizeOverlay();
    };

    const onMouseUp = () => {
      if (!activeResizeRef.current) return;
      activeResizeRef.current = null;
      syncFromEditor();
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [imageMenu]);

  // ============================================================================
  // LINK OPERATIONS
  // ============================================================================

  const handleInsertLink = () => {
    saveSelection();
    const selection = window.getSelection();
    const text = selection?.toString() || "";
    setEditingLinkPath(null);
    setLinkText(text);
    setLinkUrl("");
    setLinkOpenNewTab(false);
    closeFloatingMenus();
    setShowLinkDialog(true);
  };

  const handleSubmitLink = () => {
    // Bug #3 fix: resolve the anchor from its path at action time instead of
    // holding a live node that may have been detached by a DOM re-sync.
    const anchor =
      editingLinkPath !== null
        ? resolvePathElement<HTMLAnchorElement>(editingLinkPath)
        : null;
    submitLink(
      linkUrl,
      linkText,
      linkOpenNewTab,
      anchor,
      editorRef,
      savedRangeRef,
      insertHtml,
      replaceElement,
      syncFromEditor,
    );
    setEditingLinkPath(null);
    setShowLinkDialog(false);
  };

  const handleEditLink = (anchor: HTMLAnchorElement) => {
    // Bug #3 fix: store the child-index path, not the live node
    setEditingLinkPath(pathOfElement(anchor));
    setLinkUrl(anchor.getAttribute("href") || "");
    setLinkText(anchor.textContent || "");
    setLinkOpenNewTab(anchor.getAttribute("target") === "_blank");
    setShowLinkDialog(true);
  };

  const handleRemoveLink = () => {
    const anchor = linkMenu
      ? resolvePathElement<HTMLAnchorElement>(linkMenu.path)
      : null;
    if (!anchor) return;
    removeLinkUtil(
      anchor,
      editorRef,
      savedRangeRef,
      setLinkMenu,
      syncFromEditor,
    );
  };

  // ============================================================================
  // BIBLE BOOKMARK OPERATIONS
  // ============================================================================

  const getArticleIdFromHref = (href: string): string | null => {
    const trimmedHref = href.trim();
    if (!trimmedHref.startsWith("#")) return null;
    const hashValue = trimmedHref.slice(1).trim();
    if (!hashValue) return null;
    const matchedArticle = articles.find((article) =>
      articleIdsMatch(article.id, hashValue),
    );
    return matchedArticle?.id || null;
  };

  const openBibleDialog = (anchor?: HTMLAnchorElement) => {
    saveSelection();
    const books = getBibleBooks();
    const href = anchor?.getAttribute("href") || "";
    const parsed = anchor ? parseBibleBookmarkHash(href) : null;
    const matchedArticleId = anchor ? getArticleIdFromHref(href) : null;
    // Bug #3 fix: store the child-index path, not the live node
    setEditingBiblePath(anchor ? pathOfElement(anchor) : null);
    setBibleBook(
      parsed?.book && books.includes(parsed.book) ? parsed.book : "",
    );
    setBibleChapter(String(parsed?.chapterNumber || 1));
    setBibleVerse(parsed?.verseNumber ? String(parsed.verseNumber) : "");
    setSelectedArticleId(matchedArticleId || "");
    setShowBibleDialog(true);
  };

  const insertBibleBookmark = () => {
    openBibleDialog();
  };

  const handleSubmitBibleBookmark = () => {
    const book = bibleBook.trim();
    const chapterNumber = Number.parseInt(bibleChapter, 10);
    const trimmedVerse = bibleVerse.trim();
    const verseNumber = trimmedVerse ? Number.parseInt(trimmedVerse, 10) : null;
    if (!book || !Number.isFinite(chapterNumber) || chapterNumber < 1) return;
    if (
      verseNumber !== null &&
      (!Number.isFinite(verseNumber) || verseNumber < 1)
    )
      return;

    // Bug #3 fix: resolve the anchor from its path at action time
    const anchor =
      editingBiblePath !== null
        ? resolvePathElement<HTMLAnchorElement>(editingBiblePath)
        : null;
    submitBibleBookmark(
      book,
      chapterNumber,
      verseNumber,
      anchor,
      editorRef,
      savedRangeRef,
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    setEditingBiblePath(null);
    setShowBibleDialog(false);
    setSelectedArticleId("");
  };

  const handleSubmitArticleLink = () => {
    const normalizedArticleId = normalizeArticleId(selectedArticleId);
    if (!normalizedArticleId) return;
    // Bug #3 fix: resolve the anchor from its path at action time
    const anchor =
      editingBiblePath !== null
        ? resolvePathElement<HTMLAnchorElement>(editingBiblePath)
        : null;
    submitLink(
      `#${encodeURIComponent(normalizedArticleId)}`,
      `#${normalizedArticleId}`,
      false,
      anchor,
      editorRef,
      savedRangeRef,
      insertHtml,
      replaceElement,
      syncFromEditor,
    );
    setEditingBiblePath(null);
    setShowBibleDialog(false);
    setSelectedArticleId("");
  };

  const editBibleLink = (anchor: HTMLAnchorElement) => {
    openBibleDialog(anchor);
  };

  // ============================================================================
  // IMAGE OPERATIONS
  // ============================================================================

  const handleInsertImages = async (files: FileList | File[]) => {
    await insertImages(files, editorRef, insertHtml);
  };

  const handleApplyImageLayout = (
    size: "small" | "medium" | "full",
    align: "left" | "center" | "right",
  ) => {
    // Bug #3 fix: resolve the image from its path at action time
    const image = imageMenu
      ? resolvePathElement<HTMLImageElement>(imageMenu.path)
      : null;
    if (!image) return;
    applyImageLayout(
      image,
      size,
      align,
      editorRef,
      savedRangeRef,
      setImageMenu,
      updateResizeOverlay,
      syncFromEditor,
    );
  };

  const handleApplyImageAlignment = (align: "left" | "center" | "right") => {
    // Bug #3 fix: resolve the image from its path at action time
    const image = imageMenu
      ? resolvePathElement<HTMLImageElement>(imageMenu.path)
      : null;
    if (!image) return;
    applyImageAlignment(
      image,
      align,
      editorRef,
      savedRangeRef,
      setImageMenu,
      updateResizeOverlay,
      syncFromEditor,
    );
  };

  const handleRemoveImage = () => {
    // Bug #3 fix: resolve the image from its path at action time
    const image = imageMenu
      ? resolvePathElement<HTMLImageElement>(imageMenu.path)
      : null;
    if (!image) return;
    removeImageUtil(
      image,
      editorRef,
      savedRangeRef,
      setImageMenu,
      setResizeOverlay,
      syncFromEditor,
    );
  };

  // ============================================================================
  // TABLE OPERATIONS
  // ============================================================================

  const handleInsertTable = () => {
    insertTable(editorRef, insertHtml);
  };

  const handleAddTableRow = () => {
    addTableRow(editorRef, savedRangeRef, syncFromEditor);
  };

  const handleDeleteTableRow = () => {
    deleteTableRow(editorRef, savedRangeRef, syncFromEditor);
  };

  const handleAddTableColumn = () => {
    addTableColumn(editorRef, savedRangeRef, syncFromEditor);
  };

  const handleDeleteTableColumn = () => {
    deleteTableColumn(editorRef, savedRangeRef, syncFromEditor);
  };

  const handleDeleteTable = () => {
    deleteTable(editorRef, savedRangeRef, syncFromEditor);
  };

  // ============================================================================
  // TEXT FORMATTING OPERATIONS
  // ============================================================================

  const handleHeadingChange = (next: string) => {
    setHeadingChoice(next);
    if (next === "h1" || next === "h2" || next === "h3" || next === "p") {
      runFormatBlock(editorRef, next, syncFromEditor);
      return;
    }
    if (next === "code") {
      runFormatBlock(editorRef, "pre", syncFromEditor);
      return;
    }
    if (
      next === "quote" ||
      next === "info" ||
      next === "warning" ||
      next === "error"
    ) {
      applyAlertVariant(editorRef, next, syncFromEditor);
    }
  };

  // ============================================================================
  // TOOLBAR BUTTONS
  // ============================================================================

  const toolbarButtons = useMemo(
    () => buildToolbarButtons(execCommand),
    [],
  );

  const bibleBooks = getBibleBooks();

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className="custom-editor">
      {/* Main toolbar */}
      <div className="editor-toolbar">
        {/* Top row: undo, redo, heading select, text formatting */}
        <div className="editor-toolbar-row">
          {toolbarButtons.top.map((item) => (
            <button
              type="button"
              key={item.key}
              className="editor-toolbar-btn"
              title={item.label}
              aria-label={item.label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={item.action}
            >
              {item.icon}
            </button>
          ))}

          <select
            className="editor-toolbar-select"
            value={headingChoice}
            onChange={(event) => handleHeadingChange(event.target.value)}
            title="Headings and block styles"
            aria-label="Headings and block styles"
          >
            <option value="h1">H1</option>
            <option value="h2">H2</option>
            <option value="h3">H3</option>
            <option value="p">Paragraph</option>
            <option value="quote">Quote</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
            <option value="code">Code</option>
          </select>

          {toolbarButtons.formatting.map((item) => (
            <button
              type="button"
              key={item.key}
              className="editor-toolbar-btn"
              title={item.label}
              aria-label={item.label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={item.action}
            >
              {item.icon}
            </button>
          ))}
        </div>

        {/* Bottom row: links, images, tables, source code */}
        <div className="editor-toolbar-row">
          <button
            type="button"
            className="editor-toolbar-btn"
            title="Insert link"
            aria-label="Insert link"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleInsertLink}
          >
            <LinkIcon fontSize="small" />
          </button>
          <button
            type="button"
            className="editor-toolbar-btn"
            title="Insert Bible link"
            aria-label="Insert Bible link"
            onMouseDown={(event) => event.preventDefault()}
            onClick={insertBibleBookmark}
          >
            <BookmarkIcon fontSize="small" />
          </button>
          <button
            type="button"
            className="editor-toolbar-btn"
            title="Add highlighted verse"
            aria-label="Add highlighted verse"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              saveSelection();
              setShowHighlightDialog(true);
            }}
          >
            <EditLocationIcon fontSize="small" />
          </button>
          <label className="editor-toolbar-btn editor-file-btn">
            <ImageIcon fontSize="small" />
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                if (!event.target.files?.length) return;
                void handleInsertImages(event.target.files);
                event.currentTarget.value = "";
              }}
            />
          </label>
          <button
            type="button"
            className="editor-toolbar-btn"
            title="Table tools"
            aria-label="Table tools"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setShowTableMenu((prev) => !prev);
              focusEditor();
            }}
          >
            <TableChartIcon fontSize="small" />
          </button>
          <button
            type="button"
            className="editor-toolbar-btn"
            title={sourceMode ? "Apply source" : "View or edit HTML source"}
            aria-label={
              sourceMode ? "Apply source" : "View or edit HTML source"
            }
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (sourceMode) {
                emitContent(sourceDraft);
                setSourceMode(false);
                return;
              }
              setSourceDraft(content);
              setSourceMode(true);
            }}
          >
            <CodeIcon fontSize="small" />
          </button>
        </div>
      </div>

      {/* Table menu */}
      {/* Bug #6 fix: preventDefault on mousedown keeps the caret/selection in
          the editor so table operations targeting the current cell don't no-op */}
      {showTableMenu && (
        <div className="editor-menu">
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleInsertTable}
          >
            Insert Table
          </button>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleAddTableRow}
          >
            Add Row
          </button>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleDeleteTableRow}
          >
            Delete Row
          </button>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleAddTableColumn}
          >
            Add Column
          </button>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleDeleteTableColumn}
          >
            Delete Column
          </button>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              handleDeleteTable();
              closeFloatingMenus();
            }}
          >
            Delete Table
          </button>
        </div>
      )}

      {/* Dialogs */}
      <HighlightDialog
        show={showHighlightDialog}
        verses={allVerses}
        highlightsByVerse={highlightsByVerse}
        onSelectVerse={(verseNumber, color) => {
          insertHtml(createHighlightBadgeHtml(verseNumber, color), {
            caretAfter: true,
          });
        }}
        onClose={() => setShowHighlightDialog(false)}
        getColorForHighlight={getColorForHighlight}
      />

      <LinkDialog
        show={showLinkDialog}
        isEditing={editingLinkPath !== null}
        url={linkUrl}
        text={linkText}
        openNewTab={linkOpenNewTab}
        onUrlChange={setLinkUrl}
        onTextChange={setLinkText}
        onOpenNewTabChange={setLinkOpenNewTab}
        onSubmit={handleSubmitLink}
        onCancel={() => {
          setShowLinkDialog(false);
          setEditingLinkPath(null);
        }}
      />

      <BibleDialog
        show={showBibleDialog}
        isEditing={editingBiblePath !== null}
        book={bibleBook}
        chapter={bibleChapter}
        verse={bibleVerse}
        articleIds={articles.map((article) => article.id)}
        articleId={selectedArticleId}
        onBookChange={setBibleBook}
        onChapterChange={setBibleChapter}
        onVerseChange={setBibleVerse}
        onArticleChange={setSelectedArticleId}
        onInsertArticle={handleSubmitArticleLink}
        onSubmit={handleSubmitBibleBookmark}
        onCancel={() => {
          setShowBibleDialog(false);
          setEditingBiblePath(null);
          setSelectedArticleId("");
        }}
      />

      {/* Context Menus */}
      <LinkContextMenu
        menu={linkMenu}
        onOpen={() => {
          const anchor = linkMenu
            ? resolvePathElement<HTMLAnchorElement>(linkMenu.path)
            : null;
          openLink(anchor?.getAttribute("href") || "");
          setLinkMenu(null);
        }}
        onEdit={() => {
          const anchor = linkMenu
            ? resolvePathElement<HTMLAnchorElement>(linkMenu.path)
            : null;
          if (anchor) handleEditLink(anchor);
          setLinkMenu(null);
        }}
        onEditBible={() => {
          const anchor = linkMenu
            ? resolvePathElement<HTMLAnchorElement>(linkMenu.path)
            : null;
          if (anchor) editBibleLink(anchor);
          setLinkMenu(null);
        }}
        onRemove={handleRemoveLink}
      />

      <ImageContextMenu
        menu={imageMenu}
        onLayoutSmall={() => handleApplyImageLayout("small", "left")}
        onLayoutMedium={() => handleApplyImageLayout("medium", "center")}
        onLayoutFull={() => handleApplyImageLayout("full", "center")}
        onAlignLeft={() => handleApplyImageAlignment("left")}
        onAlignCenter={() => handleApplyImageAlignment("center")}
        onAlignRight={() => handleApplyImageAlignment("right")}
        onDelete={handleRemoveImage}
        onClose={() => setImageMenu(null)}
      />

      <ImageResizeOverlay
        overlay={resizeOverlay}
        onResizeStart={(event) => {
          event.preventDefault();
          // Bug #3 fix: resolve the image from its path at action time
          const image = imageMenu
            ? resolvePathElement<HTMLImageElement>(imageMenu.path)
            : null;
          if (!image) return;
          activeResizeRef.current = {
            startX: event.clientX,
            startWidth: image.getBoundingClientRect().width,
          };
        }}
      />

      {/* Editor content area */}
      {sourceMode ? (
        <textarea
          className="editor-source"
          value={sourceDraft}
          onChange={(event) => setSourceDraft(event.target.value)}
        />
      ) : (
        <div
          ref={editorRef}
          className="editor-content"
          contentEditable
          suppressContentEditableWarning
          onFocus={() => {
            setIsEditing(true);
            ensureParagraphStructure();
          }}
          onBlur={() => {
            setIsEditing(false);
            // Bug #4 fix: adopt a pending external value change that arrived
            // while the editor was focused, instead of clobbering user edits
            // with a stale `value` prop.
            const pending = pendingExternalValueRef.current;
            pendingExternalValueRef.current = null;
            if (pending !== null) {
              if (editorRef.current && editorRef.current.innerHTML !== pending) {
                editorRef.current.innerHTML = pending;
              }
              emitContent(pending);
            } else {
              syncFromEditor();
            }
            setTagBreadcrumb([]);
            setHeadingChoice("p");
            closeFloatingMenus();
          }}
          onBeforeInput={() => {
            ensureParagraphStructure();
          }}
          onInput={() => {
            updateTagBreadcrumb();
            ensureParagraphStructure();
            syncFromEditor();
          }}
          onKeyDown={(event) => {
            // Delete image when pressing Backspace or Delete with image selected
            if (event.key !== "Backspace" && event.key !== "Delete") return;
            const editor = editorRef.current;
            // Bug #3 fix: resolve the image from its path so this guard works
            // even after a DOM re-sync detached the original node.
            const image = imageMenu
              ? resolvePathElement<HTMLImageElement>(imageMenu.path)
              : null;
            if (!image || !editor || !editor.contains(image)) {
              return;
            }
            event.preventDefault();
            handleRemoveImage();
          }}
          onKeyUp={() => {
            saveSelection();
            updateTagBreadcrumb();
          }}
          onMouseUp={() => {
            saveSelection();
            updateTagBreadcrumb();
          }}
          onClick={(event) => {
            updateTagBreadcrumb();
            const element = event.target as HTMLElement;

            // Handle image click
            const image = element.closest("img");
            if (image instanceof HTMLImageElement) {
              const rect = image.getBoundingClientRect();
              // Bug #3 fix: store the child-index path, not the live node
              setImageMenu({
                path: pathOfElement(image),
                x: rect.left,
                y: rect.bottom + 6,
              });
              updateResizeOverlay();
              setLinkMenu(null);
              return;
            }

            // Handle link click
            setImageMenu(null);
            setResizeOverlay(null);
            const anchor = element.closest("a");
            if (!(anchor instanceof HTMLAnchorElement)) {
              setLinkMenu(null);
              return;
            }

            const href = anchor.getAttribute("href") || "";
            const isArticleLink = getArticleIdFromHref(href) !== null;
            event.preventDefault();
            const rect = anchor.getBoundingClientRect();
            // Bug #3 fix: store the child-index path, not the live node
            setLinkMenu({
              path: pathOfElement(anchor),
              x: rect.left,
              y: rect.bottom + 6,
              isBibleLink: parseBibleBookmarkHash(href) !== null || isArticleLink,
            });
          }}
          onPaste={(event) => {
            if (!event.clipboardData?.files?.length) return;
            event.preventDefault();
            void handleInsertImages(event.clipboardData.files);
          }}
          onDrop={(event) => {
            if (!event.dataTransfer?.files?.length) return;
            event.preventDefault();
            void handleInsertImages(event.dataTransfer.files);
          }}
        />
      )}

      {/* Tag breadcrumb indicator */}
      {isEditing && tagBreadcrumb.length > 0 && (
        <div className="editor-tag-breadcrumb">
          {tagBreadcrumb.map((tag, index) => (
            <React.Fragment key={index}>
              <span className="editor-tag-name">{tag}</span>
              {index < tagBreadcrumb.length - 1 && (
                <span className="editor-tag-separator">&gt;</span>
              )}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
