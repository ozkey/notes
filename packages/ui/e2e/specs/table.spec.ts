import { test, expect } from "@playwright/test";
import { openEditor, editorContent, toolbarButton, tableMenu } from "../helpers/editor";

// The table menu stays open after inserting a table, so only toggle it when
// it is not already open (clicking the toolbar button always toggles).
const openTableMenu = async (page: import("@playwright/test").Page) => {
  if (!(await tableMenu(page).isVisible())) {
    await toolbarButton(page, "Table tools").click();
  }
  await expect(tableMenu(page)).toBeVisible();
};

const insertTable = async (page: import("@playwright/test").Page) => {
  await openTableMenu(page);
  await tableMenu(page).getByRole("button", { name: "Insert Table" }).click();
  await expect(editorContent(page).locator("table")).toHaveCount(1);
};

const putCaretInFirstCell = async (page: import("@playwright/test").Page) => {
  await editorContent(page).locator("td").first().click();
};

test.describe("Table tools", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("the Table tools button toggles the menu", async ({ page }) => {
    await openTableMenu(page);
    await toolbarButton(page, "Table tools").click();
    await expect(tableMenu(page)).toBeHidden();
  });

  test("Insert Table creates a 2x2 table", async ({ page }) => {
    await insertTable(page);
    await expect(editorContent(page).locator("table tr")).toHaveCount(2);
    await expect(editorContent(page).locator("table td")).toHaveCount(4);
  });

  test("Add Row appends a row to the current table", async ({ page }) => {
    await insertTable(page);
    await putCaretInFirstCell(page);
    await openTableMenu(page);
    await tableMenu(page).getByRole("button", { name: "Add Row" }).click();

    await expect(editorContent(page).locator("table tr")).toHaveCount(3);
  });

  test("Delete Row removes the current row", async ({ page }) => {
    await insertTable(page);
    await putCaretInFirstCell(page);
    await openTableMenu(page);
    await tableMenu(page).getByRole("button", { name: "Delete Row" }).click();

    await expect(editorContent(page).locator("table tr")).toHaveCount(1);
  });

  test("Add Column adds a column to every row", async ({ page }) => {
    await insertTable(page);
    await putCaretInFirstCell(page);
    await openTableMenu(page);
    await tableMenu(page).getByRole("button", { name: "Add Column" }).click();

    await expect(editorContent(page).locator("table tr").first().locator("td")).toHaveCount(3);
  });

  test("Delete Column removes a column from every row", async ({ page }) => {
    await insertTable(page);
    await putCaretInFirstCell(page);
    await openTableMenu(page);
    await tableMenu(page).getByRole("button", { name: "Add Column" }).click();
    await openTableMenu(page);
    await tableMenu(page).getByRole("button", { name: "Delete Column" }).click();

    await expect(editorContent(page).locator("table tr").first().locator("td")).toHaveCount(2);
  });

  // KNOWN EDITOR BUG — see tickets/005: "Delete Table" mutates the detached
  // draft clone in replaceElementUndoably, so the live table is never removed.
  // Marked as test.fail() so the suite stays green and flips once fixed.
  test.fail("Delete Table removes the whole table", async ({ page }) => {
    await insertTable(page);
    await putCaretInFirstCell(page);
    await openTableMenu(page);
    await tableMenu(page).getByRole("button", { name: "Delete Table" }).click();

    await expect(editorContent(page).locator("table")).toHaveCount(0);
  });

  test("row operations are no-ops outside of a table", async ({ page }) => {
    await editorContent(page).click();
    await page.keyboard.type("plain text");
    await openTableMenu(page);
    await tableMenu(page).getByRole("button", { name: "Add Row" }).click();
    await tableMenu(page).getByRole("button", { name: "Delete Row" }).click();

    await expect(editorContent(page)).toContainText("plain text");
    await expect(editorContent(page).locator("table")).toHaveCount(0);
  });
});