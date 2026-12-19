import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  editorHtml,
  selectAllInEditor,
} from "../helpers/editor";

test.describe("Ordered list button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("wraps selected text in an ordered list", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("first item");
    await selectAllInEditor(page);
    await toolbarButton(page, "Ordered list").click();

    await expect(editorContent(page).locator("ol li")).toHaveText("first item");
  });

  test("toggles the ordered list off when clicked again", async ({ page }) => {
    await selectAllInEditor(page);
    await page.keyboard.type("first item");
    await selectAllInEditor(page);

    await toolbarButton(page, "Ordered list").click();
    await expect(editorContent(page).locator("ol li")).toHaveCount(1);

    await toolbarButton(page, "Ordered list").click();
    expect(await editorHtml(page)).not.toContain("<ol");
  });

  test("creates separate list items for separate lines", async ({ page }) => {
    await editorContent(page).click();
    await page.keyboard.type("one");
    await page.keyboard.press("Enter");
    await page.keyboard.type("two");
    await selectAllInEditor(page);
    await toolbarButton(page, "Ordered list").click();

    await expect(editorContent(page).locator("ol li")).toHaveCount(2);
    await expect(editorContent(page).locator("ol li").nth(0)).toHaveText("one");
    await expect(editorContent(page).locator("ol li").nth(1)).toHaveText("two");
  });
});