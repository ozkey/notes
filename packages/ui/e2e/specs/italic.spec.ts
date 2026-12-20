import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  editorHtml,
  selectAllInEditor,
} from "../helpers/editor";

test.describe("Italic button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("italics selected text", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("italic me");
    await selectAllInEditor(page);
    await toolbarButton(page, "Italic").click();

    expect(await editorHtml(page)).toMatch(/<(i|em)>/i);
    await expect(editorContent(page)).toHaveText("italic me");
  });

  test("toggles italic off when clicked again", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("italic me");
    await selectAllInEditor(page);

    await toolbarButton(page, "Italic").click();
    expect(await editorHtml(page)).toMatch(/<(i|em)>/i);

    await toolbarButton(page, "Italic").click();
    expect(await editorHtml(page)).not.toMatch(/<(i|em)>/i);
  });
});