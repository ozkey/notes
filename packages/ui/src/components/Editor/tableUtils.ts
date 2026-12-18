// Utilities for table manipulation (insert, add/remove rows and columns)

import { replaceElementUndoably, withSelectedNode } from "./selectionUtils";
import { findParentTag } from "./utils";

/**
 * Helper to perform an action on the current table cell
 * Finds the cell, row, and table containing the cursor
 *
 * Bug #6 fix: the return type used to be `void` even though callers checked
 * `if (result)` to decide whether to sync. It now returns the replaced table
 * (or null when the mutation made no change), matching what callers expect.
 *
 * Note: `savedRangeRef` is forwarded to replaceElementUndoably for signature
 * compatibility; the selection itself is read from window.getSelection().
 */
export const withCurrentCell = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  callback: (
    table: HTMLTableElement,
    row: HTMLTableRowElement,
    cellIndex: number,
  ) => void,
): HTMLTableElement | null => {
  const selection = window.getSelection();
  const node = selection?.anchorNode || null;
  if (!editorRef.current) return null;
  const cell =
    findParentTag(node, editorRef.current, "TD") ||
    findParentTag(node, editorRef.current, "TH");
  if (!cell) return null;
  const row = cell.parentElement;
  const table = row?.closest("table");
  if (
    !(row instanceof HTMLTableRowElement) ||
    !(table instanceof HTMLTableElement) ||
    !(cell instanceof HTMLTableCellElement)
  ) {
    return null;
  }
  const nextTable = replaceElementUndoably(table, editorRef, savedRangeRef, (draftTable) => {
    const draftRow = draftTable.rows[row.rowIndex];
    if (!(draftRow instanceof HTMLTableRowElement)) return;
    callback(draftTable, draftRow, cell.cellIndex);
  });
  return nextTable;
};

/**
 * Finds the table containing the current selection, if any.
 */
export const findCurrentTable = (
  editorRef: React.RefObject<HTMLDivElement | null>,
): HTMLTableElement | null => {
  if (!editorRef.current) return null;
  const selection = window.getSelection();
  const node = selection?.anchorNode || null;
  const cell =
    findParentTag(node, editorRef.current, "TD") ||
    findParentTag(node, editorRef.current, "TH");
  if (!cell) return null;
  return cell.closest("table") as HTMLTableElement | null;
};

/**
 * Inserts a table with 2x2 cells at the current selection
 * @param editorRef - Reference to the editor element
 * @param insertHtmlAtSelection - Function to insert HTML
 */
export const insertTable = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  insertHtmlAtSelection: (html: string) => void,
) => {
  insertHtmlAtSelection(
    `<table class="editor-table"><tbody><tr><td><br /></td><td><br /></td></tr><tr><td><br /></td><td><br /></td></tr></tbody></table><p><br /></p>`,
  );
};

/**
 * Adds a row to the current table after the current row
 * @param editorRef - Reference to the editor element
 * @param savedRangeRef - Reference to store the current selection
 * @param syncFromEditor - Callback to sync content after changes
 */
export const addTableRow = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  syncFromEditor: () => void,
) => {
  const result = withCurrentCell(editorRef, savedRangeRef, (table, row) => {
    const newRow = table.insertRow(row.rowIndex + 1);
    const columns = row.cells.length || 1;
    for (let index = 0; index < columns; index += 1) {
      const cell = newRow.insertCell();
      cell.innerHTML = "<br />";
    }
  });
  if (result) syncFromEditor();
};

/**
 * Deletes a row from the current table
 * @param editorRef - Reference to the editor element
 * @param savedRangeRef - Reference to store the current selection
 * @param syncFromEditor - Callback to sync content after changes
 */
export const deleteTableRow = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  syncFromEditor: () => void,
) => {
  const result = withCurrentCell(editorRef, savedRangeRef, (_table, row) => {
    if (row.parentElement?.children.length === 1) return;
    row.remove();
  });
  if (result) syncFromEditor();
};

/**
 * Adds a column to the current table after the current column
 * @param editorRef - Reference to the editor element
 * @param savedRangeRef - Reference to store the current selection
 * @param syncFromEditor - Callback to sync content
 */
export const addTableColumn = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  syncFromEditor: () => void,
) => {
  const result = withCurrentCell(editorRef, savedRangeRef, (table, _row, cellIndex) => {
    for (const row of Array.from(table.rows)) {
      const cell = row.insertCell(cellIndex + 1);
      cell.innerHTML = "<br />";
    }
  });
  if (result) syncFromEditor();
};

/**
 * Deletes a column from the current table
 * @param editorRef - Reference to the editor element
 * @param savedRangeRef - Reference to store the current selection
 * @param syncFromEditor - Callback to sync content
 */
export const deleteTableColumn = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  syncFromEditor: () => void,
) => {
  const result = withCurrentCell(editorRef, savedRangeRef, (table, _row, cellIndex) => {
    // Bug #6 fix: previously only the FIRST row was checked, so ragged tables
    // could have their last column deleted. Guard on the widest row instead.
    const widestRowCells = Array.from(table.rows).reduce(
      (max, row) => Math.max(max, row.cells.length),
      0,
    );
    if (widestRowCells <= 1) return;
    for (const row of Array.from(table.rows)) {
      if (row.cells[cellIndex]) row.deleteCell(cellIndex);
    }
  });
  if (result) syncFromEditor();
};

/**
 * Deletes the entire table containing the current cell and leaves an empty
 * paragraph behind so the caret has a place to land.
 *
 * Bug #6 fix: the previous implementation ran `table.remove()` inside a
 * replaceElementUndoably mutation — but that mutation operates on a *detached
 * clone*, so `remove()` was a no-op (a detached node has no parent) and the
 * table was never actually deleted. We now select the real table node and
 * replace it via execCommand (undoable) with an empty paragraph.
 *
 * @param savedRangeRef - unused; kept for API symmetry with the other table ops
 */
export const deleteTable = (
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  syncFromEditor: () => void,
) => {
  const table = findCurrentTable(editorRef);
  if (!table) return;

  const removed = withSelectedNode(table, editorRef, (selection) => {
    try {
      if (document.execCommand("insertHTML", false, "<p><br></p>")) {
        return true;
      }
    } catch (e) {
      console.warn("Failed to delete table via execCommand:", e);
    }
    // Fallback: direct range manipulation
    try {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const paragraph = document.createElement("p");
      paragraph.innerHTML = "<br>";
      range.insertNode(paragraph);
      range.setStart(paragraph.firstChild || paragraph, 0);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      return true;
    } catch (e) {
      console.warn("Failed to delete table:", e);
      return false;
    }
  });

  if (removed) syncFromEditor();
};
