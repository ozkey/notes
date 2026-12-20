import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  editorHtml,
  selectAllInEditor,
} from "../helpers/editor";

test.describe("Strikethrough button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("strikes through selected text", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("strike me");
    await selectAllInEditor(page);
    await toolbarButton(page, "Strikethrough").click();

    expect(await editorHtml(page)).toMatch(/<(strike|del|s)>|line-through/i);
    await expect(editorContent(page)).toHaveText("strike me");
  });

  test("toggles strikethrough off when clicked again", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("strike me");
    await selectAllInEditor(page);

    await toolbarButton(page, "Strikethrough").click();
    expect(await editorHtml(page)).toMatch(/<(strike|del|s)>|line-through/i);

    await toolbarButton(page, "Strikethrough").click();
    expect(await editorHtml(page)).not.toMatch(/<(strike|del|s)>/i);
  });
});