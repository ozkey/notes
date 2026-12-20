/**
 * Standalone fixture harness for Editor E2E tests.
 *
 * Served by webpack-dev-server (see e2e/fixture/webpack.config.mjs) on port 3100.
 *
 * Query parameters:
 * - ?mode=bible      -> mount the editor with a "bible" tab (Matthew chapter 1,
 *                       verses 1-10 available for the highlight dialog)
 * - ?value=<html>    -> initial editor content (URL-encoded HTML)
 * - ?articles=a,b,c   -> article ids available in the Bible dialog article select
 */
import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import Editor from "../../src/components/Editor/Editor";
import BibleContext, {
  type BibleContextType,
} from "../../src/contexts/BibleContext";
import type { ArticleEntry, TabState } from "../../src/contexts/BibleTypes";

// The editor reads the list of Bible books from a window global (see
// components/Editor/utils.ts getBibleBooks). Provide a small fixed list so the
// Bible dialog behaves deterministically in tests.
(window as unknown as { BIBLE_BOOKS?: string[] }).BIBLE_BOOKS = [
  "Genesis",
  "Exodus",
  "Leviticus",
  "Matthew",
  "Mark",
  "Luke",
  "John",
  "Romans",
];

const BIBLE_TEXT = {
  books: [
    {
      name: "Matthew",
      chapters: [
        {
          chapter: 1,
          verses: Array.from({ length: 10 }, (_, index) => ({
            verse: String(index + 1),
            text: `Matthew 1:${index + 1}`,
          })),
        },
      ],
    },
  ],
};

const readParams = () => {
  const params = new URLSearchParams(window.location.search);
  return {
    mode: params.get("mode") === "bible" ? "bible" : "notes",
    value: params.get("value") ?? "",
    articles: (params.get("articles") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  };
};

const noop = () => {};

const FixtureApp: React.FC = () => {
  const { mode, value: initialValue, articles } = useMemo(readParams, []);
  // The Editor is a controlled component: the parent must feed changed content
  // back through the `value` prop. Keep the controlled value in state so the
  // editor's value-sync effect never sees a stale value (which would wipe the
  // DOM on blur).
  const [value, setValue] = useState(initialValue);
  const [lastChange, setLastChange] = useState(value);

  const contextValue = useMemo<BibleContextType>(() => {
    const tab: TabState =
      mode === "bible"
        ? {
            mode: "bible",
            selectedBook: "Matthew",
            chapterNumber: 1,
            verseNumber: null,
            articleId: null,
            searchQuery: null,
          }
        : {
            mode: "home",
            selectedBook: null,
            chapterNumber: 1,
            verseNumber: null,
            articleId: null,
            searchQuery: null,
          };

    const articleEntries: ArticleEntry[] = articles.map((id) => ({
      id,
      text: "",
    }));

    return {
      tabs: [tab],
      currentTab: 0,
      setCurrentTab: noop,
      addTab: noop,
      closeTab: noop,
      moveTab: noop,
      updateTab: noop,
      books: ["Matthew"],
      notes: [],
      articles: articleEntries,
      lastFileSyncDate: undefined,
      setLastFileSyncDate: noop,
      hasUnsavedChanges: false,
      bibleText: mode === "bible" ? BIBLE_TEXT : null,
      loadingBibleText: false,
      loadBibleText: async () => {},
      bibleTranslations: [],
      selectedBibleTranslation: "cpdv",
      setSelectedBibleTranslation: noop,
      setNoteForBookChapter: noop,
      setArticleById: noop,
      replaceAllNotes: noop,
      replaceAllArticles: noop,
      openHomeInCurrentTab: noop,
      openBibleInCurrentTab: noop,
      openBibleInNewTab: noop,
      openArticleInCurrentTab: noop,
      openArticleInNewTab: noop,
      openSearchInCurrentTab: noop,
      openSearchInNewTab: noop,
      saveNotesToFile: async () => false,
      loadNotesFromFile: async () => false,
      editorOpen: false,
      setEditorOpen: noop,
      setHighlight: noop,
      removeHighlight: noop,
      getHighlights: () => [],
    };
  }, [mode, articles]);

  return (
    <BibleContext.Provider value={contextValue}>
      <Editor
        value={value}
        onChange={(html) => {
          setValue(html);
          setLastChange(html);
        }}
      />
      {/* Test hook: mirrors the latest onChange payload for assertions */}
      <pre id="change-output" style={{ display: "none" }}>
        {lastChange}
      </pre>
    </BibleContext.Provider>
  );
};

const container = document.getElementById("root");
if (!container) {
  throw new Error("Fixture root element #root not found");
}
createRoot(container).render(<FixtureApp />);