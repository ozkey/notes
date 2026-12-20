import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  editorHtml,
  selectAllInEditor,
} from "../helpers/editor";

test.describe("Outdent button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("undoes an indent", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("content");
    await selectAllInEditor(page);

    await toolbarButton(page, "Indent").click();
    const indented = await editorHtml(page);
    expect(indented).toMatch(/<blockquote|margin-left|padding-left/i);

    await toolbarButton(page, "Outdent").click();
    const outdented = await editorHtml(page);
    expect(outdented).not.toMatch(/<blockquote/i);
  });

  test("keeps the text content intact", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("content");
    await selectAllInEditor(page);

    await toolbarButton(page, "Indent").click();
    await toolbarButton(page, "Outdent").click();

    await expect(editorContent(page)).toContainText("content");
  });
});