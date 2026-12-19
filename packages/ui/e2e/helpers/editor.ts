import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Shared helpers for the Editor E2E tests.
 */

export interface OpenEditorOptions {
  /** "bible" mounts the editor with a Bible tab (Matthew ch. 1) so verse-related features work */
  mode?: "notes" | "bible";
  /** Initial editor content (HTML). */
  value?: string;
  /** Article ids offered in the Bible dialog article select. */
  articles?: string[];
}

/** Opens the fixture page with the Editor mounted. */
export async function openEditor(
  page: Page,
  options: OpenEditorOptions = {},
): Promise<void> {
  const params = new URLSearchParams();
  if (options.mode) params.set("mode", options.mode);
  if (options.value !== undefined) params.set("value", options.value);
  if (options.articles?.length) params.set("articles", options.articles.join(","));
  const query = params.toString();
  await page.goto(query ? `/?${query}` : "/");
  await expect(page.locator(".editor-content")).toBeAttached();
}

/** The contenteditable editor area. */
export const editorContent = (page: Page): Locator =>
  page.locator(".editor-content");

/** A toolbar button by its accessible name (aria-label). */
export const toolbarButton = (page: Page, name: string): Locator =>
  page.getByRole("button", { name, exact: true });

/** The heading/block-style select in the toolbar. */
export const headingSelect = (page: Page): Locator =>
  page.getByLabel("Headings and block styles");

/** The hidden file input used by the image toolbar button. */
export const imageFileInput = (page: Page): Locator =>
  page.locator('input[type="file"]');

/** The table tools menu (.editor-menu). */
export const tableMenu = (page: Page): Locator =>
  page.locator(".editor-menu");

/** Floating context menus (links, images). */
export const floatingMenu = (page: Page): Locator =>
  page.locator(".editor-floating-menu");

/** The currently open modal dialog (.editor-modal). */
export const modal = (page: Page): Locator =>
  page.locator(".editor-modal");

/** The HTML source textarea shown in source mode. */
export const sourceArea = (page: Page): Locator =>
  page.locator("textarea.editor-source");

/** Hidden element mirroring the latest onChange payload. */
export const changeOutput = (page: Page): Locator =>
  page.locator("#change-output");

/** Focuses the editor and types text. */
export async function typeInEditor(page: Page, text: string): Promise<void> {
  await editorContent(page).click();
  await page.keyboard.type(text);
}

/** Selects all content inside the editor. */
export async function selectAllInEditor(page: Page): Promise<void> {
  await editorContent(page).click();
  await page.keyboard.press("Control+a");
}

/** Returns the inner HTML of the editor content area. */
export async function editorHtml(page: Page): Promise<string> {
  return editorContent(page).innerHTML();
}

/** Builds a tiny valid PNG file for upload tests. */
export function makeTestPng(name = "test.png"): {
  name: string;
  mimeType: string;
  buffer: Buffer;
} {
  // 1x1 transparent PNG
  const base64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  return { name, mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

/** Builds a small non-image file used to verify filtering. */
export function makeTestTextFile(name = "notes.txt"): {
  name: string;
  mimeType: string;
  buffer: Buffer;
} {
  return { name, mimeType: "text/plain", buffer: Buffer.from("not an image") };
}