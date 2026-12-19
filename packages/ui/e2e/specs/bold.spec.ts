import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  editorHtml,
  selectAllInEditor,
} from "../helpers/editor";

test.describe("Bold button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("bolds selected text", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("bold me");
    await selectAllInEditor(page);
    await toolbarButton(page, "Bold").click();

    expect(await editorHtml(page)).toMatch(/<(b|strong)>/i);
    await expect(editorContent(page)).toHaveText("bold me");
  });

  test("toggles bold off when clicked again", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("bold me");
    await selectAllInEditor(page);

    await toolbarButton(page, "Bold").click();
    expect(await editorHtml(page)).toMatch(/<(b|strong)>/i);

    await toolbarButton(page, "Bold").click();
    const html = await editorHtml(page);
    expect(html).not.toMatch(/<(b|strong)>/i);
  });

  test("keeps the text content when toggling bold", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("keep me");
    await selectAllInEditor(page);
    await toolbarButton(page, "Bold").click();
    await toolbarButton(page, "Bold").click();

    await expect(editorContent(page)).toHaveText("keep me");
  });
});