import {
  runExec,
  runFormatBlock,
  insertHtmlAtSelection,
  getColorForHighlight,
  createHighlightBadgeHtml,
  applyAlertVariant,
  normalizeEditorRoot,
} from "../components/Editor/formattingUtils";

function makeEditorRef(
  el: HTMLDivElement | null,
): React.RefObject<HTMLDivElement | null> {
  return { current: el } as React.RefObject<HTMLDivElement | null>;
}

beforeEach(() => {
  document.body.innerHTML = "";
  (document as any).execCommand = jest.fn().mockReturnValue(true);
});

// ─── getColorForHighlight ─────────────────────────────────────────────────────

describe("getColorForHighlight", () => {
  test("returns color for green", () => {
    expect(getColorForHighlight("green")).toBe("#C8E6C9");
  });

  test("returns color for blue", () => {
    expect(getColorForHighlight("blue")).toBe("#BBDEFB");
  });

  test("returns color for pink", () => {
    expect(getColorForHighlight("pink")).toBe("#F8BBD0");
  });

  test("returns color for red", () => {
    expect(getColorForHighlight("red")).toBe("#FFCDD2");
  });

  test("returns color for orange", () => {
    expect(getColorForHighlight("orange")).toBe("#FFE0B2");
  });

  test("returns color for purple", () => {
    expect(getColorForHighlight("purple")).toBe("#E1BEE7");
  });

  test("returns #FFFFFF for unknown color", () => {
    expect(getColorForHighlight("unknown")).toBe("#FFFFFF");
  });
});

// ─── createHighlightBadgeHtml ─────────────────────────────────────────────────

describe("createHighlightBadgeHtml", () => {
  test("creates badge with verse number and color", () => {
    const html = createHighlightBadgeHtml(5, "green");
    expect(html).toContain('data-color="green"');
    expect(html).toContain(">5<");
  });

  test("includes contenteditable=false", () => {
    const html = createHighlightBadgeHtml(1, "blue");
    expect(html).toContain('contenteditable="false"');
  });

  test("includes editor-highlight-badge class", () => {
    const html = createHighlightBadgeHtml(1, "blue");
    expect(html).toContain('class="editor-highlight-badge"');
  });

  test("separates the badge from following text with non-breaking spaces (ticket 007)", () => {
    // Chrome's insertHTML whitespace normalization swallows regular spaces
    // at block boundaries; the separator must use &nbsp; so the space
    // around the dash always survives.
    const html = createHighlightBadgeHtml(3, "white");
    expect(html).toContain("</span>\u00A0-\u00A0");
    expect(html).not.toContain("</span> - ");
  });
});

// ─── runExec ──────────────────────────────────────────────────────────────────

describe("runExec", () => {
  test("calls document.execCommand and syncFromEditor", () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();

    runExec(editorRef, "bold", syncFromEditor);

    expect(document.execCommand).toHaveBeenCalledWith("bold", false, undefined);
    expect(syncFromEditor).toHaveBeenCalled();
  });

  test("does nothing when editorRef.current is null", () => {
    const syncFromEditor = jest.fn();
    runExec(makeEditorRef(null), "bold", syncFromEditor);

    expect(document.execCommand).not.toHaveBeenCalled();
    expect(syncFromEditor).not.toHaveBeenCalled();
  });

  test("passes valueArg to execCommand", () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();

    runExec(editorRef, "formatBlock", syncFromEditor, "h1");

    expect(document.execCommand).toHaveBeenCalledWith(
      "formatBlock",
      false,
      "h1",
    );
  });

  test("still calls syncFromEditor when execCommand throws", () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();
    (document as any).execCommand = jest.fn().mockImplementation(() => {
      throw new Error("not supported");
    });

    expect(() => runExec(editorRef, "bold", syncFromEditor)).not.toThrow();
    expect(syncFromEditor).toHaveBeenCalled();
  });
});

// ─── runFormatBlock ───────────────────────────────────────────────────────────

describe("runFormatBlock", () => {
  test("calls runExec with formatBlock command", () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();

    runFormatBlock(editorRef, "h1", syncFromEditor);

    expect(document.execCommand).toHaveBeenCalledWith(
      "formatBlock",
      false,
      "h1",
    );
    expect(syncFromEditor).toHaveBeenCalled();
  });
});

// ─── insertHtmlAtSelection ────────────────────────────────────────────────────

describe("insertHtmlAtSelection", () => {
  test("returns early when editorRef.current is null", () => {
    const syncFromEditor = jest.fn();
    insertHtmlAtSelection(makeEditorRef(null), "<b>test</b>", syncFromEditor);
    expect(syncFromEditor).not.toHaveBeenCalled();
  });

  test("appends to editor when no selection (rangeCount = 0)", () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();

    jest.spyOn(window, "getSelection").mockReturnValue({
      rangeCount: 0,
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
      getRangeAt: jest.fn(),
    } as any);

    insertHtmlAtSelection(editorRef, "<b>hello</b>", syncFromEditor);

    expect(div.innerHTML).toContain("<b>hello</b>");
    expect(syncFromEditor).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test("appends to editor when getSelection returns null", () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();

    jest.spyOn(window, "getSelection").mockReturnValue(null);

    insertHtmlAtSelection(editorRef, "<b>world</b>", syncFromEditor);

    expect(div.innerHTML).toContain("<b>world</b>");
    expect(syncFromEditor).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test("inserts at selection when selection exists", () => {
    const div = document.createElement("div");
    div.innerHTML = "<p>existing</p>";
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();

    const range = document.createRange();
    range.selectNodeContents(div);

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn().mockReturnValue(range),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    };
    jest.spyOn(window, "getSelection").mockReturnValue(mockSelection as any);

    insertHtmlAtSelection(editorRef, "<span>inserted</span>", syncFromEditor);

    expect(document.execCommand).toHaveBeenCalledWith(
      "insertHTML",
      false,
      "<span>inserted</span>",
    );
    expect(syncFromEditor).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test("uses preferred range when current selection is outside editor", () => {
    const div = document.createElement("div");
    div.innerHTML = "<p>hello world</p>";
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();

    const paragraphText = div.querySelector("p")!.firstChild as Text;
    const preferredRange = document.createRange();
    preferredRange.setStart(paragraphText, 6);
    preferredRange.collapse(true);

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

    insertHtmlAtSelection(
      editorRef,
      '<a href="#Genesis:1">Genesis 1</a>',
      syncFromEditor,
      preferredRange,
    );

    expect(div.innerHTML).toContain(
      '<p>hello <a href="#Genesis:1">Genesis 1</a>world</p>',
    );
    expect(mockSelection.addRange).toHaveBeenCalled();
    expect(syncFromEditor).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test("prefers preferred range over current in-editor selection", () => {
    const div = document.createElement("div");
    div.innerHTML = "<p>hello world</p>";
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();

    const paragraphText = div.querySelector("p")!.firstChild as Text;
    const preferredRange = document.createRange();
    preferredRange.setStart(paragraphText, 6);
    preferredRange.collapse(true);

    const currentRange = document.createRange();
    currentRange.setStart(paragraphText, 0);
    currentRange.collapse(true);

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn().mockReturnValue(currentRange),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    };
    jest.spyOn(window, "getSelection").mockReturnValue(mockSelection as any);
    (document as any).execCommand = jest.fn().mockReturnValue(false);

    insertHtmlAtSelection(
      editorRef,
      "<span>X</span>",
      syncFromEditor,
      preferredRange,
    );

    expect(div.innerHTML).toContain("<p>hello <span>X</span>world</p>");
    expect(syncFromEditor).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test("places the caret after the inserted highlight badge (insertHTML path)", () => {
    const div = document.createElement("div");
    div.innerHTML = "<p>alpha beta</p>";
    document.body.appendChild(div);
    const text = div.querySelector("p")!.firstChild as Text;
    const range = document.createRange();
    range.setStart(text, 6);
    range.collapse(true);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);

    // Simulate a browser that leaves the caret *before* the inserted content.
    (document as any).execCommand = jest.fn(
      (_c: string, _u: boolean, html: string) => {
        const r = window.getSelection()!.getRangeAt(0);
        const tmp = document.createElement("div");
        tmp.innerHTML = html;
        const frag = document.createDocumentFragment();
        while (tmp.firstChild) frag.appendChild(tmp.firstChild);
        r.insertNode(frag);
        r.collapse(true);
        return true;
      },
    );

    insertHtmlAtSelection(
      makeEditorRef(div),
      createHighlightBadgeHtml(7, "green"),
      jest.fn(),
      range,
      { caretAfter: true },
    );

    const caret = window.getSelection()!.getRangeAt(0);
    expect(caret.collapsed).toBe(true);
    const badge = div.querySelector(".editor-highlight-badge")!;
    const inserted = document.createRange();
    inserted.setStartBefore(badge);
    inserted.setEnd(caret.startContainer, caret.startOffset);
    // Everything inserted (badge + "\u00A0-\u00A0" separator) lies before
    // the caret. The separator uses non-breaking spaces so Chrome cannot
    // collapse them at block boundaries (ticket 007).
    expect(inserted.toString()).toBe("7\u00A0-\u00A0");
    expect(div.textContent).toBe("alpha 7\u00A0-\u00A0beta");
    expect(div.querySelector("#editor-caret-marker")).toBeNull();
  });

  test("uses insertHTML command for highlighted verse insertion", () => {
    const div = document.createElement("div");
    div.innerHTML = "<p>alpha beta</p>";
    document.body.appendChild(div);
    const editorRef = makeEditorRef(div);
    const syncFromEditor = jest.fn();

    const paragraphText = div.querySelector("p")!.firstChild as Text;
    const preferredRange = document.createRange();
    preferredRange.setStart(paragraphText, 6);
    preferredRange.collapse(true);

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(preferredRange);

    const badgeHtml = createHighlightBadgeHtml(7, "green");
    insertHtmlAtSelection(editorRef, badgeHtml, syncFromEditor, preferredRange);

    expect(document.execCommand).toHaveBeenCalledWith(
      "insertHTML",
      false,
      badgeHtml,
    );
    expect(syncFromEditor).toHaveBeenCalled();
  });
});

// ─── applyAlertVariant ────────────────────────────────────────────────────────

describe("applyAlertVariant", () => {
  test("returns early when editorRef.current is null after runFormatBlock", () => {
    const syncFromEditor = jest.fn();
    // editorRef is null so both runFormatBlock and applyAlertVariant return early
    applyAlertVariant(makeEditorRef(null), "info", syncFromEditor);
    // syncFromEditor called by runFormatBlock only if editor is set - should not be called
    expect(syncFromEditor).not.toHaveBeenCalled();
  });

  test("applies 'quote' class as empty string", () => {
    const editor = document.createElement("div");
    const blockquote = document.createElement("blockquote");
    blockquote.className = "old-class";
    editor.appendChild(blockquote);
    document.body.appendChild(editor);

    const editorRef = makeEditorRef(editor);
    const syncFromEditor = jest.fn();

    // Mock getSelection to return anchorNode inside blockquote
    jest.spyOn(window, "getSelection").mockReturnValue({
      anchorNode: blockquote,
      rangeCount: 1,
      getRangeAt: jest.fn().mockReturnValue({
        deleteContents: jest.fn(),
        insertNode: jest.fn(),
        collapse: jest.fn(),
      }),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any);

    applyAlertVariant(editorRef, "quote", syncFromEditor);

    expect(blockquote.className).toBe("");
    jest.restoreAllMocks();
  });

  test("applies 'editor-alert-info' class for info variant", () => {
    const editor = document.createElement("div");
    const blockquote = document.createElement("blockquote");
    editor.appendChild(blockquote);
    document.body.appendChild(editor);

    const editorRef = makeEditorRef(editor);
    const syncFromEditor = jest.fn();

    jest.spyOn(window, "getSelection").mockReturnValue({
      anchorNode: blockquote,
      rangeCount: 1,
      getRangeAt: jest.fn().mockReturnValue({
        deleteContents: jest.fn(),
        insertNode: jest.fn(),
        collapse: jest.fn(),
      }),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any);

    applyAlertVariant(editorRef, "info", syncFromEditor);

    expect(blockquote.className).toBe("editor-alert-info");
    jest.restoreAllMocks();
  });

  test("does nothing when no blockquote parent found", () => {
    const editor = document.createElement("div");
    const p = document.createElement("p");
    editor.appendChild(p);
    document.body.appendChild(editor);

    const editorRef = makeEditorRef(editor);
    const syncFromEditor = jest.fn();

    jest.spyOn(window, "getSelection").mockReturnValue({
      anchorNode: p,
      rangeCount: 1,
      getRangeAt: jest.fn().mockReturnValue({
        deleteContents: jest.fn(),
        insertNode: jest.fn(),
        collapse: jest.fn(),
      }),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any);

    applyAlertVariant(editorRef, "warning", syncFromEditor);

    // syncFromEditor is called once by runExec but not the second time in applyAlertVariant
    expect(syncFromEditor).toHaveBeenCalledTimes(1);
    jest.restoreAllMocks();
  });
});

// ─── normalizeEditorRoot ───────────────────────────────────────────────────────

describe("normalizeEditorRoot", () => {
  function makeEditor(html: string): HTMLDivElement {
    const editor = document.createElement("div");
    editor.innerHTML = html;
    document.body.appendChild(editor);
    return editor;
  }

  test("moves an escaped badge back into the preceding block (ticket 006)", () => {
    const editor = makeEditor(
      '<p>Hello</p><span class="editor-highlight-badge" contenteditable="false">3</span> - ',
    );

    normalizeEditorRoot(editor);

    expect(editor.innerHTML).toBe(
      '<p>Hello<span class="editor-highlight-badge" contenteditable="false">3</span> - </p>',
    );
  });

  test("removes a stray caret-marker span left by native redo", () => {
    const editor = makeEditor(
      '<p>Hello</p><span id="editor-caret-marker"></span>',
    );

    normalizeEditorRoot(editor);

    expect(editor.querySelector("#editor-caret-marker")).toBeNull();
    expect(editor.innerHTML).toBe("<p>Hello</p>");
  });

  test("repairs the exact DOM state native redo produces (ticket 006)", () => {
    const editor = makeEditor(
      '<p>Hello</p><span class="editor-highlight-badge" data-color="white" contenteditable="false">3</span> - <span id="editor-caret-marker"></span>',
    );

    normalizeEditorRoot(editor);

    expect(editor.innerHTML).toBe(
      '<p>Hello<span class="editor-highlight-badge" data-color="white" contenteditable="false">3</span> - </p>',
    );
  });

  test("moves escaped content that precedes every block into the first block", () => {
    const editor = makeEditor(
      '<span contenteditable="false">3</span> - <p>Hello</p>',
    );

    normalizeEditorRoot(editor);

    expect(editor.innerHTML).toBe(
      '<p><span contenteditable="false">3</span> - Hello</p>',
    );
  });

  test("wraps stray content in a paragraph when the editor has no blocks", () => {
    const editor = makeEditor('<span contenteditable="false">3</span> - ');

    normalizeEditorRoot(editor);

    expect(editor.innerHTML).toBe(
      '<p><span contenteditable="false">3</span> - </p>',
    );
  });

  test("leaves whitespace-only text and block content untouched", () => {
    const html = "<p>One</p>\n<p>Two</p><!-- note -->";
    const editor = makeEditor(html);

    normalizeEditorRoot(editor);

    expect(editor.innerHTML).toBe(html);
  });

  test("is idempotent", () => {
    const editor = makeEditor(
      '<p>Hello</p><span contenteditable="false">3</span> - <span id="editor-caret-marker"></span>',
    );

    normalizeEditorRoot(editor);
    const once = editor.innerHTML;
    normalizeEditorRoot(editor);

    expect(editor.innerHTML).toBe(once);
  });
});
