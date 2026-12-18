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
export {};
//# sourceMappingURL=harness.d.ts.map