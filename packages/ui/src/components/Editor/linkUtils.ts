// Utilities for link and Bible bookmark handling

import {
  replaceElementUndoably,
  removeNodeUndoably,
} from "./selectionUtils";
import { createBibleBookmarkHtml, canOpenLinkHref, getBibleBooks, escapeHtml } from "./utils";

/**
 * Submits a link insertion or edit
 * @param url - The link URL
 * @param text - The link display text
 * @param openNewTab - Whether to open in new tab
 * @param editingAnchor - The anchor being edited, or null for new link
 * @param editorRef - Reference to the editor element
 * @param savedRangeRef - Reference to selection state
 * @param insertHtmlAtSelection - Function to insert HTML
 * @param replaceElement - Function to replace element
 * @param syncFromEditor - Callback to sync content
 */
export const submitLink = (
  url: string,
  text: string,
  openNewTab: boolean,
  editingAnchor: HTMLAnchorElement | null,
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  insertHtmlAtSelection: (html: string) => void,
  replaceElement: <T extends HTMLElement>(
    element: T,
    mutate: (draft: T) => void,
  ) => T | null,
  syncFromEditor: () => void,
) => {
  const href = url.trim();
  if (!href) return;

  const linkText = text.trim() || href;
  // Bug #1 fix: previously only " was escaped, so text/URLs containing < or >
  // could break the markup or inject HTML. escapeHtml covers & " < > ' and is
  // safe inside a double-quoted attribute value.
  const safeHref = escapeHtml(href);
  const safeText = escapeHtml(linkText);
  // Bug #2 fix: rel="noopener noreferrer" prevents the opened page from
  // reaching back through window.opener (reverse tabnabbing).
  const targetAttrs = openNewTab
    ? ' target="_blank" rel="noopener noreferrer"'
    : "";
  const html = `<a href="${safeHref}"${targetAttrs}>${safeText}</a>`;

  if (editingAnchor) {
    const updated = replaceElement(editingAnchor, (anchor) => {
      anchor.setAttribute("href", href);
      if (openNewTab) {
        anchor.setAttribute("target", "_blank");
        anchor.setAttribute("rel", "noopener noreferrer");
      } else {
        // Remove (rather than set to "") so no empty target attribute lingers
        anchor.removeAttribute("target");
        anchor.removeAttribute("rel");
      }
      anchor.textContent = linkText;
    });
    if (updated) syncFromEditor();
  } else {
    insertHtmlAtSelection(html);
  }
};

/**
 * Removes a link from the editor
 * @param anchor - The anchor element to remove
 * @param editorRef - Reference to the editor element
 * @param savedRangeRef - Reference to selection state
 * @param setLinkMenu - State setter for link menu
 * @param syncFromEditor - Callback to sync content
 */
export const removeLink = (
  anchor: HTMLAnchorElement,
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  setLinkMenu: (state: any) => void,
  syncFromEditor: () => void,
) => {
  removeNodeUndoably(anchor, editorRef);
  setLinkMenu(null);
  syncFromEditor();
};

/**
 * Opens a link in a new window/tab
 * Validates the link href for security before opening
 * @param href - The link href
 */
export const openLink = (href: string) => {
  if (!canOpenLinkHref(href)) return;
  const isExternalUrl = /^https?:/.test(href);
  if (isExternalUrl) {
    // Bug #2 fix: "noopener" prevents the opened page from accessing
    // window.opener (reverse tabnabbing).
    window.open(href, "_blank", "noopener,noreferrer");
  } else {
    window.location.href = href;
  }
};

/**
 * Submits a Bible bookmark insertion or edit
 * @param book - The Bible book name
 * @param chapterNumber - The chapter number
 * @param editingAnchor - The anchor being edited, or null for new bookmark
 * @param editorRef - Reference to the editor element
 * @param savedRangeRef - Reference to selection state
 * @param insertHtmlAtSelection - Function to insert HTML
 * @param replaceElement - Function to replace element
 * @param syncFromEditor - Callback to sync content
 */
export const submitBibleBookmark = (
  book: string,
  chapterNumber: number,
  verseNumber: number | null,
  editingAnchor: HTMLAnchorElement | null,
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  insertHtmlAtSelection: (html: string) => void,
  replaceElement: <T extends HTMLElement>(
    element: T,
    mutate: (draft: T) => void,
  ) => T | null,
  syncFromEditor: () => void,
) => {
  const selection = { book, chapterNumber, verseNumber };

  if (editingAnchor) {
    const updated = replaceElement(editingAnchor, (anchor) => {
      const wrapper = document.createElement("div");
      wrapper.innerHTML = createBibleBookmarkHtml(selection);
      const replacement =
        wrapper.firstElementChild as HTMLAnchorElement | null;
      if (!replacement) return;
      anchor.setAttribute("href", replacement.getAttribute("href") || "#");
      anchor.textContent = replacement.textContent || "";
    });
    if (updated) syncFromEditor();
  } else {
    insertHtmlAtSelection(createBibleBookmarkHtml(selection));
  }
};
