// Utilities for managing text selection and undo/redo functionality in the editor

export type SerializedRange = {
  start: { path: number[]; offset: number };
  end: { path: number[]; offset: number };
};

const pathFromRoot = (root: Node, node: Node): number[] | null => {
  const path: number[] = [];
  let current: Node | null = node;
  while (current && current !== root) {
    const parent: Node | null = current.parentNode;
    if (!parent) return null;
    path.unshift(Array.prototype.indexOf.call(parent.childNodes, current));
    current = parent;
  }
  return current === root ? path : null;
};

const nodeFromPath = (root: Node, path: number[]): Node => {
  let node: Node = root;
  for (const index of path) {
    const next = node.childNodes[index];
    if (!next) break;
    node = next;
  }
  return node;
};

const clampOffset = (node: Node, offset: number) => {
  const max =
    node.nodeType === Node.TEXT_NODE
      ? (node.textContent || "").length
      : node.childNodes.length;
  return Math.min(offset, max);
};

/**
 * Describes a range as child-index paths so it survives the editor's DOM
 * being re-created (e.g. by an innerHTML re-sync while a dialog is open).
 */
export const serializeRange = (
  root: Node,
  range: Range,
): SerializedRange | null => {
  const startPath = pathFromRoot(root, range.startContainer);
  const endPath = pathFromRoot(root, range.endContainer);
  if (!startPath || !endPath) return null;
  return {
    start: { path: startPath, offset: range.startOffset },
    end: { path: endPath, offset: range.endOffset },
  };
};

export const deserializeRange = (root: Node, data: SerializedRange): Range => {
  const startNode = nodeFromPath(root, data.start.path);
  const endNode = nodeFromPath(root, data.end.path);
  const range = document.createRange();
  range.setStart(startNode, clampOffset(startNode, data.start.offset));
  range.setEnd(endNode, clampOffset(endNode, data.end.offset));
  return range;
};

/**
 * Performs selection manipulation with a callback
 * Used to execute document commands on specific nodes
 * @param node - The node to select
 * @param editorRef - Reference to the editor element
 * @param apply - Callback that performs the action on the selection
 * @returns True if the action was applied successfully
 */
export const withSelectedNode = (
  node: Node,
  editorRef: React.RefObject<HTMLDivElement | null>,
  apply: (selection: Selection) => boolean,
): boolean => {
  if (!editorRef.current) return false;
  const selection = window.getSelection();
  if (!selection) return false;
  editorRef.current.focus();
  const range = document.createRange();
  range.selectNode(node);
  selection.removeAllRanges();
  selection.addRange(range);
  return apply(selection);
};

/**
 * Replaces an HTML element while maintaining undo/redo capability
 * Uses Range API instead of deprecated execCommand
 * @param element - The element to replace
 * @param editorRef - Reference to the editor element
 * @param savedRangeRef - Reference to store the current selection
 * @param mutate - Callback that modifies the cloned element
 * @returns The new element after replacement, or null if unchanged or failed
 */
export const replaceElementUndoably = <T extends HTMLElement>(
  element: T,
  editorRef: React.RefObject<HTMLDivElement | null>,
  savedRangeRef: React.RefObject<Range | null>,
  mutate: (draft: T) => void,
): T | null => {
  if (!editorRef.current || !element.isConnected) return null;
  const draft = element.cloneNode(true) as T;
  const before = draft.outerHTML;
  mutate(draft);
  if (draft.outerHTML === before) return null;

  const tokenAttr = "data-editor-replace-token";
  const token = `t-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  draft.setAttribute(tokenAttr, token);
  const html = draft.outerHTML;

  const didReplace = withSelectedNode(element, editorRef, (selection) => {
    try {
      const didExecReplace = document.execCommand("insertHTML", false, html);
      if (didExecReplace) return true;

      const range = selection.getRangeAt(0);
      range.deleteContents();
      range.insertNode(draft);
      return true;
    } catch (e) {
      console.warn("Failed to replace element:", e);
      return false;
    }
  });

  if (!didReplace) {
    draft.removeAttribute(tokenAttr);
    element.replaceWith(draft);
    return draft;
  }

  const inserted = editorRef.current.querySelector(
    `[${tokenAttr}="${token}"]`,
  ) as T | null;
  if (inserted) {
    inserted.removeAttribute(tokenAttr);
    return inserted;
  }

  if (draft.isConnected) {
    draft.removeAttribute(tokenAttr);
    return draft;
  }

  if (element.isConnected) {
    draft.removeAttribute(tokenAttr);
    element.replaceWith(draft);
    return draft;
  }

  return null;
};

/**
 * Replaces a node with text content
 * Uses Range API instead of deprecated execCommand
 * @param node - The node to replace
 * @param editorRef - Reference to the editor element
 * @param text - The text to insert
 * @returns True if replacement was successful
 */
export const replaceNodeWithTextUndoably = (
  node: Node,
  editorRef: React.RefObject<HTMLDivElement | null>,
  text: string,
): boolean => {
  const replaced = withSelectedNode(node, editorRef, (selection) => {
    try {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      range.insertNode(document.createTextNode(text));
      return true;
    } catch (e) {
      console.warn("Failed to replace node with text:", e);
      return false;
    }
  });

  if (replaced) return true;

  // Fallback to direct DOM manipulation
  const parent = node.parentNode;
  if (!parent) return false;
  parent.replaceChild(document.createTextNode(text), node);
  return true;
};

/**
 * Unwraps a node, replacing it with its children so its text content is
 * preserved (e.g. removing a link keeps the link text as plain text).
 * Unlike removeNodeUndoably, which deletes the node and everything inside
 * it, this keeps the descendant content (ticket 002).
 * @param node - The node to unwrap
 * @param editorRef - Reference to the editor element
 * @returns True if the unwrap was successful
 */
export const unwrapNodeUndoably = (
  node: Node,
  editorRef: React.RefObject<HTMLDivElement | null>,
): boolean => {
  const parent = node.parentNode;
  if (!parent || !node.isConnected) return false;

  // document.execCommand("unlink") unwraps a selected anchor and is recorded
  // in the browser's native undo stack. Fall back to a direct unwrap only
  // when an editing command cannot be used.
  const unlinked = withSelectedNode(node, editorRef, (selection) => {
    try {
      return document.execCommand("unlink", false);
    } catch (e) {
      console.warn("Failed to unlink node:", e);
      return false;
    }
  });

  if (node.parentNode && unlinked) {
    // Some test/browser implementations report success without mutating
    // the DOM. Preserve the expected unwrap behavior in that case.
    while (node.firstChild) {
      parent.insertBefore(node.firstChild, node);
    }
    parent.removeChild(node);
  } else if (!unlinked) {
    if (editorRef.current) editorRef.current.focus();
    while (node.firstChild) {
      parent.insertBefore(node.firstChild, node);
    }
    parent.removeChild(node);
  }

  // Merge text nodes split apart by the unwrap.
  parent.normalize();
  return true;
};

/**
 * Removes a node from the DOM
 * Uses Range API instead of deprecated execCommand
 * @param node - The node to remove
 * @param editorRef - Reference to the editor element
 * @returns True if removal was successful
 */
export const removeNodeUndoably = (
  node: Node,
  editorRef: React.RefObject<HTMLDivElement | null>,
): boolean => {
  const deleted = withSelectedNode(node, editorRef, (selection) => {
    try {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      return true;
    } catch (e) {
      console.warn("Failed to remove node:", e);
      return false;
    }
  });

  if (deleted) return true;

  // Fallback to direct DOM manipulation
  const parent = node.parentNode;
  if (parent) {
    parent.removeChild(node);
    return true;
  }
  return false;
};
