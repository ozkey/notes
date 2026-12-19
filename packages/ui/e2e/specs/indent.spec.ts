import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  editorHtml,
  selectAllInEditor,
} from "../helpers/editor";

test.describe("Indent button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("indents the current block", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("indented content");
    await selectAllInEditor(page);

    const before = await editorHtml(page);
    await toolbarButton(page, "Indent").click();
    const after = await editorHtml(page);

    expect(after).not.toEqual(before);
    // Chromium wraps indented paragraphs in a blockquote
    expect(after).toMatch(/<blockquote|margin-left|padding-left/i);
  });

  test("keeps the text content intact", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("indented content");
    await selectAllInEditor(page);
    await toolbarButton(page, "Indent").click();

    await expect(editorContent(page)).toContainText("indented content");
  });
});