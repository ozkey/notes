import { test, expect } from "@playwright/test";
import { openEditor, editorContent, toolbarButton, modal } from "../helpers/editor";

test.describe("Add highlighted verse button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page, { mode: "bible" });
  });

  test("opens the verse selection dialog", async ({ page }) => {
    await toolbarButton(page, "Add highlighted verse").click();
    await expect(modal(page)).toBeVisible();
    await expect(modal(page).locator("h3")).toHaveText("Select Verse to Insert");
  });

  test("shows a button for every verse in the chapter", async ({ page }) => {
    await toolbarButton(page, "Add highlighted verse").click();
    // The fixture provides Matthew chapter 1 with 10 verses
    for (let verse = 1; verse <= 10; verse += 1) {
      await expect(
        modal(page).getByRole("button", { name: String(verse), exact: true }),
      ).toBeVisible();
    }
  });

  test("inserts a highlight badge when a verse is selected", async ({ page }) => {
    await toolbarButton(page, "Add highlighted verse").click();
    await modal(page).getByRole("button", { name: "3", exact: true }).click();

    await expect(modal(page)).toBeHidden();
    await expect(editorContent(page).locator(".editor-highlight-badge")).toHaveText("3");
  });

  test("cancel closes the dialog without inserting a badge", async ({ page }) => {
    await toolbarButton(page, "Add highlighted verse").click();
    await modal(page).getByRole("button", { name: "Cancel" }).click();

    await expect(modal(page)).toBeHidden();
    await expect(editorContent(page).locator(".editor-highlight-badge")).toHaveCount(0);
  });

  test("shows an empty state when there are no verses", async ({ page }) => {
    // notes mode has no bible text loaded
    await page.goto("/");
    await expect(page.locator(".editor-content")).toBeAttached();
    await toolbarButton(page, "Add highlighted verse").click();
    await expect(modal(page)).toContainText("No verses available");
  });
});