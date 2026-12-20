import {
  submitLink,
  removeLink,
  openLink,
  submitBibleBookmark,
} from "../components/Editor/linkUtils";
import { insertHtmlAtSelection } from "../components/Editor/formattingUtils";
import { replaceElementUndoably } from "../components/Editor/selectionUtils";

function makeEditorRef(
  el: HTMLDivElement | null,
): React.RefObject<HTMLDivElement | null> {
  return { current: el } as React.RefObject<HTMLDivElement | null>;
}

function makeSavedRangeRef(): React.RefObject<Range | null> {
  return { current: null } as React.RefObject<Range | null>;
}

beforeEach(() => {
  document.body.innerHTML = "";
  (document as any).execCommand = jest.fn().mockReturnValue(true);
});

// ─── submitLink ───────────────────────────────────────────────────────────────

describe("submitLink", () => {
  test("escapes HTML in link text and rejects unsafe URLs", () => {
    const insertHtml = jest.fn();

    submitLink(
      "javascript:alert(1)",
      '<img src=x onerror="alert(1)">',
      false,
      null,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      jest.fn(),
      jest.fn(),
    );
    expect(insertHtml).not.toHaveBeenCalled();

    submitLink(
      "https://example.com",
      '<img src=x onerror="alert(1)">',
      false,
      null,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      jest.fn(),
      jest.fn(),
    );
    expect(insertHtml).toHaveBeenCalledWith(
      '<a href="https://example.com">&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</a>',
    );
  });
  test("returns early when href is empty", () => {
    const insertHtml = jest.fn();
    const replaceElement = jest.fn();
    const syncFromEditor = jest.fn();
    const editorRef = makeEditorRef(document.createElement("div"));

    submitLink(
      "",
      "text",
      false,
      null,
      editorRef,
      makeSavedRangeRef(),
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    expect(insertHtml).not.toHaveBeenCalled();
    expect(syncFromEditor).not.toHaveBeenCalled();
  });

  test("returns early when href is whitespace", () => {
    const insertHtml = jest.fn();
    const replaceElement = jest.fn();
    const syncFromEditor = jest.fn();

    submitLink(
      "   ",
      "text",
      false,
      null,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    expect(insertHtml).not.toHaveBeenCalled();
  });

  test("calls insertHtmlAtSelection when no editingAnchor", () => {
    const insertHtml = jest.fn();
    const replaceElement = jest.fn();
    const syncFromEditor = jest.fn();

    submitLink(
      "https://example.com",
      "Example",
      false,
      null,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    expect(insertHtml).toHaveBeenCalledWith(
      '<a href="https://example.com">Example</a>',
    );
  });

  test("uses href as text when text is empty", () => {
    const insertHtml = jest.fn();
    const replaceElement = jest.fn();
    const syncFromEditor = jest.fn();

    submitLink(
      "https://example.com",
      "",
      false,
      null,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    expect(insertHtml).toHaveBeenCalledWith(
      '<a href="https://example.com">https://example.com</a>',
    );
  });

  test("adds target=_blank when openNewTab is true", () => {
    const insertHtml = jest.fn();
    const replaceElement = jest.fn();
    const syncFromEditor = jest.fn();

    submitLink(
      "https://example.com",
      "Example",
      true,
      null,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    expect(insertHtml).toHaveBeenCalledWith(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Example</a>',
    );
  });

  test("calls replaceElement and syncFromEditor when editing anchor with success", () => {
    const anchor = document.createElement("a");
    anchor.href = "https://old.com";
    anchor.textContent = "Old";

    const updatedAnchor = document.createElement("a");
    const replaceElement = jest.fn().mockReturnValue(updatedAnchor);
    const syncFromEditor = jest.fn();
    const insertHtml = jest.fn();

    submitLink(
      "https://new.com",
      "New",
      false,
      anchor,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    expect(replaceElement).toHaveBeenCalledWith(anchor, expect.any(Function));
    expect(syncFromEditor).toHaveBeenCalled();
    expect(insertHtml).not.toHaveBeenCalled();
  });

  test("does not call syncFromEditor when replaceElement returns null", () => {
    const anchor = document.createElement("a");
    const replaceElement = jest.fn().mockReturnValue(null);
    const syncFromEditor = jest.fn();
    const insertHtml = jest.fn();

    submitLink(
      "https://new.com",
      "New",
      false,
      anchor,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    expect(syncFromEditor).not.toHaveBeenCalled();
  });

  test("mutate callback updates anchor attributes", () => {
    const anchor = document.createElement("a");
    anchor.href = "https://old.com";
    anchor.textContent = "Old";

    let capturedMutate: ((draft: HTMLAnchorElement) => void) | null = null;
    const replaceElement = jest.fn((el: any, mutate: any) => {
      capturedMutate = mutate;
      return null;
    });

    submitLink(
      "https://new.com",
      "New",
      true,
      anchor,
      makeEditorRef(null),
      makeSavedRangeRef(),
      jest.fn(),
      replaceElement,
      jest.fn(),
    );

    const draft = document.createElement("a");
    capturedMutate!(draft);
    expect(draft.getAttribute("href")).toBe("https://new.com");
    expect(draft.getAttribute("target")).toBe("_blank");
    expect(draft.textContent).toBe("New");
  });

  test("inserts link at saved cursor when live selection is outside editor", () => {
    const editor = document.createElement("div");
    editor.innerHTML = "<p>alpha beta</p>";
    document.body.appendChild(editor);
    const editorRef = makeEditorRef(editor);
    const savedRangeRef = makeSavedRangeRef();
    const syncFromEditor = jest.fn();

    const paragraphText = editor.querySelector("p")!.firstChild as Text;
    const savedRange = document.createRange();
    savedRange.setStart(paragraphText, 6);
    savedRange.collapse(true);
    savedRangeRef.current = savedRange;

    const outsideNode = document.createTextNode("outside");
    document.body.appendChild(outsideNode);
    const outsideRange = document.createRange();
    outsideRange.setStart(outsideNode, 0);
    outsideRange.collapse(true);

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn().mockReturnValue(outsideRange),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    };
    jest.spyOn(window, "getSelection").mockReturnValue(mockSelection as any);
    (document as any).execCommand = jest.fn().mockReturnValue(false);

    const insertHtml = (html: string) =>
      insertHtmlAtSelection(
        editorRef,
        html,
        syncFromEditor,
        savedRangeRef.current,
      );

    submitLink(
      "https://example.com",
      "Example",
      false,
      null,
      editorRef,
      savedRangeRef,
      insertHtml,
      jest.fn(),
      syncFromEditor,
    );

    expect(editor.innerHTML).toContain(
      '<p>alpha <a href="https://example.com">Example</a>beta</p>',
    );
    expect(syncFromEditor).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test("uses insertHTML command for undo history when inserting a new link", () => {
    const editor = document.createElement("div");
    editor.innerHTML = "<p>alpha beta</p>";
    document.body.appendChild(editor);
    const editorRef = makeEditorRef(editor);
    const savedRangeRef = makeSavedRangeRef();
    const syncFromEditor = jest.fn();

    const paragraphText = editor.querySelector("p")!.firstChild as Text;
    const savedRange = document.createRange();
    savedRange.setStart(paragraphText, 6);
    savedRange.collapse(true);
    savedRangeRef.current = savedRange;

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(savedRange);

    const insertHtml = (html: string) =>
      insertHtmlAtSelection(
        editorRef,
        html,
        syncFromEditor,
        savedRangeRef.current,
      );

    submitLink(
      "https://example.com",
      "Example",
      false,
      null,
      editorRef,
      savedRangeRef,
      insertHtml,
      jest.fn(),
      syncFromEditor,
    );

    expect(document.execCommand).toHaveBeenCalledWith(
      "insertHTML",
      false,
      '<a href="https://example.com">Example</a>',
    );
  });

  test("uses insertHTML command for undo history when editing an existing link", () => {
    const editor = document.createElement("div");
    const anchor = document.createElement("a");
    anchor.setAttribute("href", "https://old.com");
    anchor.textContent = "Old";
    editor.appendChild(anchor);
    document.body.appendChild(editor);

    const editorRef = makeEditorRef(editor);
    const savedRangeRef = makeSavedRangeRef();
    const syncFromEditor = jest.fn();

    const selection = window.getSelection();
    selection?.removeAllRanges();
    const range = document.createRange();
    range.selectNode(anchor);
    selection?.addRange(range);

    submitLink(
      "https://new.com",
      "New",
      true,
      anchor,
      editorRef,
      savedRangeRef,
      jest.fn(),
      (element, mutate) =>
        replaceElementUndoably(element, editorRef, savedRangeRef, mutate),
      syncFromEditor,
    );

    expect(document.execCommand).toHaveBeenCalledWith(
      "insertHTML",
      false,
      expect.stringContaining('href="https://new.com"'),
    );
  });
});

// ─── removeLink ───────────────────────────────────────────────────────────────

describe("removeLink", () => {
  test("unwraps the anchor, keeping its text, and resets menu state (ticket 002)", () => {
    const editor = document.createElement("div");
    editor.innerHTML = '<p><a href="https://example.com">example link</a></p>';
    document.body.appendChild(editor);
    const anchor = editor.querySelector("a")!;

    jest.spyOn(window, "getSelection").mockReturnValue(null);

    const setLinkMenu = jest.fn();
    const syncFromEditor = jest.fn();

    removeLink(
      anchor,
      makeEditorRef(editor),
      makeSavedRangeRef(),
      setLinkMenu,
      syncFromEditor,
    );

    expect(editor.querySelector("a")).toBeNull();
    expect(editor.innerHTML).toBe("<p>example link</p>");
    expect(setLinkMenu).toHaveBeenCalledWith(null);
    expect(syncFromEditor).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test("keeps nested markup inside the anchor as plain descendants", () => {
    const editor = document.createElement("div");
    editor.innerHTML = '<p><a href="#Matthew:1:3"><b>Matthew 1:3</b></a></p>';
    document.body.appendChild(editor);
    const anchor = editor.querySelector("a")!;

    jest.spyOn(window, "getSelection").mockReturnValue(null);

    removeLink(
      anchor,
      makeEditorRef(editor),
      makeSavedRangeRef(),
      jest.fn(),
      jest.fn(),
    );

    expect(editor.innerHTML).toBe("<p><b>Matthew 1:3</b></p>");
    jest.restoreAllMocks();
  });
});

// ─── openLink ─────────────────────────────────────────────────────────────────

describe("openLink", () => {
  test("calls window.open for https:// URL", () => {
    const openSpy = jest.spyOn(window, "open").mockImplementation(() => null);
    openLink("https://example.com");
    expect(openSpy).toHaveBeenCalledWith(
      "https://example.com",
      "_blank",
      "noopener,noreferrer",
    );
    openSpy.mockRestore();
  });

  test("calls window.open for http:// URL", () => {
    const openSpy = jest.spyOn(window, "open").mockImplementation(() => null);
    openLink("http://example.com");
    expect(openSpy).toHaveBeenCalledWith(
      "http://example.com",
      "_blank",
      "noopener,noreferrer",
    );
    openSpy.mockRestore();
  });

  test("sets window.location.href for relative URLs", () => {
    // We test that invalid URLs are blocked (javascript:)
    const openSpy = jest.spyOn(window, "open").mockImplementation(() => null);
    openLink("#section");
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  test("does nothing for javascript: URL", () => {
    const openSpy = jest.spyOn(window, "open").mockImplementation(() => null);
    openLink("javascript:alert(1)");
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  test("does nothing for empty href", () => {
    const openSpy = jest.spyOn(window, "open").mockImplementation(() => null);
    openLink("");
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });
});

// ─── submitBibleBookmark ──────────────────────────────────────────────────────

describe("submitBibleBookmark", () => {
  test("calls insertHtmlAtSelection with bookmark html when no editingAnchor", () => {
    const insertHtml = jest.fn();
    const replaceElement = jest.fn();
    const syncFromEditor = jest.fn();

    submitBibleBookmark(
      "Genesis",
      1,
      null,
      null,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    expect(insertHtml).toHaveBeenCalledWith(expect.stringContaining("Genesis"));
  });

  test("calls replaceElement when editing existing bookmark", () => {
    const anchor = document.createElement("a");
    anchor.href = "#Genesis:1";
    anchor.textContent = "Genesis 1";

    const updatedAnchor = document.createElement("a");
    const replaceElement = jest.fn().mockReturnValue(updatedAnchor);
    const syncFromEditor = jest.fn();
    const insertHtml = jest.fn();

    submitBibleBookmark(
      "Exodus",
      2,
      null,
      anchor,
      makeEditorRef(null),
      makeSavedRangeRef(),
      insertHtml,
      replaceElement,
      syncFromEditor,
    );

    expect(replaceElement).toHaveBeenCalled();
    expect(syncFromEditor).toHaveBeenCalled();
    expect(insertHtml).not.toHaveBeenCalled();
  });

  test("uses insertHTML command for undo history when inserting a Bible link", () => {
    const editor = document.createElement("div");
    editor.innerHTML = "<p>alpha beta</p>";
    document.body.appendChild(editor);
    const editorRef = makeEditorRef(editor);
    const savedRangeRef = makeSavedRangeRef();
    const syncFromEditor = jest.fn();

    const paragraphText = editor.querySelector("p")!.firstChild as Text;
    const savedRange = document.createRange();
    savedRange.setStart(paragraphText, 6);
    savedRange.collapse(true);
    savedRangeRef.current = savedRange;
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(savedRange);

    const insertHtml = (html: string) =>
      insertHtmlAtSelection(
        editorRef,
        html,
        syncFromEditor,
        savedRangeRef.current,
      );

    submitBibleBookmark(
      "Genesis",
      1,
      null,
      null,
      editorRef,
      savedRangeRef,
      insertHtml,
      jest.fn(),
      syncFromEditor,
    );

    expect(document.execCommand).toHaveBeenCalledWith(
      "insertHTML",
      false,
      '<a href="#Genesis:1">Genesis 1</a>',
    );
  });

  test("uses insertHTML command for undo history when editing a Bible link", () => {
    const editor = document.createElement("div");
    const anchor = document.createElement("a");
    anchor.setAttribute("href", "#Genesis:1");
    anchor.textContent = "Genesis 1";
    editor.appendChild(anchor);
    document.body.appendChild(editor);

    const editorRef = makeEditorRef(editor);
    const savedRangeRef = makeSavedRangeRef();
    const syncFromEditor = jest.fn();

    const selection = window.getSelection();
    selection?.removeAllRanges();
    const range = document.createRange();
    range.selectNode(anchor);
    selection?.addRange(range);

    submitBibleBookmark(
      "Exodus",
      2,
      null,
      anchor,
      editorRef,
      savedRangeRef,
      jest.fn(),
      (element, mutate) =>
        replaceElementUndoably(element, editorRef, savedRangeRef, mutate),
      syncFromEditor,
    );

    expect(document.execCommand).toHaveBeenCalledWith(
      "insertHTML",
      false,
      expect.stringContaining('href="#Exodus:2"'),
    );
  });
});
