import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  editorHtml,
  selectAllInEditor,
} from "../helpers/editor";

test.describe("Underline button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("underlines selected text", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("underline me");
    await selectAllInEditor(page);
    await toolbarButton(page, "Underline").click();

    expect(await editorHtml(page)).toMatch(/<u>/i);
    await expect(editorContent(page)).toHaveText("underline me");
  });

  test("toggles underline off when clicked again", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("underline me");
    await selectAllInEditor(page);

    await toolbarButton(page, "Underline").click();
    expect(await editorHtml(page)).toMatch(/<u>/i);

    await toolbarButton(page, "Underline").click();
    expect(await editorHtml(page)).not.toMatch(/<u>/i);
  });
});