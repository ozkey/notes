import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  editorHtml,
} from "../helpers/editor";

test.describe("Undo button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page, { value: "<p>start</p>" });
  });

  test("reverts text typed after load", async ({ page }) => {
    await editorContent(page).click();
    await page.keyboard.type(" typed text");
    await expect(editorContent(page)).toHaveText("start typed text");

    await toolbarButton(page, "Undo").click();
    await expect(editorContent(page)).toHaveText("start");
  });

  test("reverts a formatting change", async ({ page }) => {
    await editorContent(page).click();
    await page.keyboard.press("Control+a");
    await toolbarButton(page, "Bold").click();
    expect(await editorHtml(page)).toMatch(/<(b|strong)>/i);

    await toolbarButton(page, "Undo").click();
    await expect(editorHtml(page)).resolves.toEqual("<p>start</p>");
  });
});