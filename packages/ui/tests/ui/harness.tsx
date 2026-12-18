/**
 * UI test harness for the Editor component.
 *
 * Mounted in a real browser (see run.js) with a fake BibleContext so the
 * Editor renders standalone. Exposes deterministic hooks on `window.harness`
 * that the puppeteer runner uses to set up caret positions and inspect DOM
 * structure.
 */
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import BibleContext from "../../src/contexts/BibleContext";
import Editor from "../../src/components/Editor/Editor";

// ---------------------------------------------------------------------------
// Fake Bible data so the highlight dialog has verses to offer
// ---------------------------------------------------------------------------
const VERSE_COUNT = 12;

const BIBLE_TEXT = {
  books: [
    {
      name: "TestBook",
      chapters: [
        {
          chapter: 1,
          verses: Array.from({ length: VERSE_COUNT }, (_, i) => ({
            verse: String(i + 1),
            text: `Verse ${i + 1} text.`,
          })),
        },
      ],
    },
  ],
};

const fakeBibleContext = {
  tabs: [
    {
      mode: "bible",
      selectedBook: "TestBook",
      chapterNumber: 1,
      verseNumber: null,
      articleId: null,
      searchQuery: "",
    },
  ],
  currentTab: 0,
  articles: [],
  getHighlights: () => [],
  bibleText: BIBLE_TEXT,
} as never;

function App() {
  const params = new URLSearchParams(window.location.search);
  const [value, setValue] = useState(params.get("initial") ?? "<p>d</p>");
  return (
    <BibleContext.Provider value={fakeBibleContext}>
      <Editor value={value} onChange={setValue} />
    </BibleContext.Provider>
  );
}

createRoot(document.getElementById("root")!).render(<App />);

// ---------------------------------------------------------------------------
// Test hooks
// ---------------------------------------------------------------------------
const content = (): HTMLDivElement | null =>
  document.querySelector(".editor-content");

interface Harness {
  getEditorHtml: () => string | null;
  /** Tag names of direct children of the contenteditable div. */
  topLevelTags: () => string[];
  /** Number of non-empty text nodes that are direct children of the editor. */
  looseTopLevelText: () => number;
  /** Focus the editor and place the caret in the text of block #blockIndex. */
  placeCaretInBlockText: (blockIndex: number, offset: number) => boolean;
  /** Describe the current caret position relative to the editor. */
  caretInfo: () => {
    atEditorRoot: boolean;
    anchorTag: string;
    offset: number;
    collapsed: boolean;
  } | null;
  ready: boolean;
}

declare global {
  interface Window {
    harness: Harness;
  }
}

window.harness = {
  ready: true,
  getEditorHtml: () => content()?.innerHTML ?? null,
  topLevelTags: () =>
    Array.from(content()?.children ?? []).map((child) => child.tagName),
  looseTopLevelText: () =>
    Array.from(content()?.childNodes ?? []).filter(
      (node) =>
        node.nodeType === Node.TEXT_NODE &&
        (node.textContent ?? "").trim() !== "",
    ).length,
  placeCaretInBlockText: (blockIndex: number, offset: number) => {
    const editor = content();
    if (!editor) return false;
    const block = editor.children[blockIndex];
    if (!block) return false;
    editor.focus();
    const textNode = Array.from(block.childNodes).find(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent !== "",
    ) as Text | undefined;
    const selection = window.getSelection();
    if (!selection) return false;
    const range = document.createRange();
    if (textNode) {
      range.setStart(textNode, Math.min(offset, textNode.length));
    } else {
      range.setStart(block, 0);
    }
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  },
  caretInfo: () => {
    const editor = content();
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    const anchor = range.startContainer;
    return {
      atEditorRoot: anchor === editor,
      anchorTag:
        anchor.parentElement?.tagName ?? anchor.nodeName ?? "unknown",
      offset: range.startOffset,
      collapsed: range.collapsed,
    };
  },
};