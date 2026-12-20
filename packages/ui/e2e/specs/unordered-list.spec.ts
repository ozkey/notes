import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  editorHtml,
  selectAllInEditor,
} from "../helpers/editor";

test.describe("Unordered list button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("wraps selected text in an unordered list", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("first item");
    await selectAllInEditor(page);
    await toolbarButton(page, "Unordered list").click();

    await expect(editorContent(page).locator("ul li")).toHaveText("first item");
  });

  test("toggles the unordered list off when clicked again", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("first item");
    await selectAllInEditor(page);

    await toolbarButton(page, "Unordered list").click();
    await expect(editorContent(page).locator("ul li")).toHaveCount(1);

    await toolbarButton(page, "Unordered list").click();
    expect(await editorHtml(page)).not.toContain("<ul");
  });

  test("creates separate list items for separate lines", async ({ page }) => {
    await editorContent(page).click();
    await page.keyboard.type("one");
    await page.keyboard.press("Enter");
    await page.keyboard.type("two");
    await selectAllInEditor(page);
    await toolbarButton(page, "Unordered list").click();

    await expect(editorContent(page).locator("ul li")).toHaveCount(2);
    await expect(editorContent(page).locator("ul li").nth(0)).toHaveText("one");
    await expect(editorContent(page).locator("ul li").nth(1)).toHaveText("two");
  });
});