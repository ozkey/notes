import { test, expect } from "@playwright/test";
import { openEditor, editorContent, toolbarButton } from "../helpers/editor";

test.describe("Redo button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page, { value: "<p>start</p>" });
  });

  test("re-applies content removed by undo", async ({ page }) => {
    await editorContent(page).click();
    await page.keyboard.type(" added text");
    await expect(editorContent(page)).toHaveText("start added text");

    await toolbarButton(page, "Undo").click();
    await expect(editorContent(page)).toHaveText("start");

    await toolbarButton(page, "Redo").click();
    await expect(editorContent(page)).toHaveText("start added text");
  });

  test("redoes a formatting change after undo", async ({ page }) => {
    await editorContent(page).click();
    await page.keyboard.press("Control+a");
    await toolbarButton(page, "Bold").click();

    await toolbarButton(page, "Undo").click();
    await toolbarButton(page, "Redo").click();

    await expect(editorContent(page)).toHaveText("start");
    const html = await editorContent(page).innerHTML();
    expect(html).toMatch(/<(b|strong)>/i);
  });
});