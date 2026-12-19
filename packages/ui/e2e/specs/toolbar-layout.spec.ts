import { test, expect } from "@playwright/test";
import { openEditor } from "../helpers/editor";

test.describe("Toolbar layout", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("renders the documented toolbar buttons in order", async ({ page }) => {
    const rows = page.locator(".editor-toolbar-row");
    await expect(rows).toHaveCount(2);

    // Row 1: undo, redo, heading select, bold..outdent
    const row1Buttons = rows.nth(0).getByRole("button");
    await expect(row1Buttons).toHaveCount(10);
    await expect(row1Buttons.nth(0)).toHaveAttribute("aria-label", "Undo");
    await expect(row1Buttons.nth(1)).toHaveAttribute("aria-label", "Redo");
    await expect(row1Buttons.nth(2)).toHaveAttribute("aria-label", "Bold");
    await expect(row1Buttons.nth(3)).toHaveAttribute("aria-label", "Italic");
    await expect(row1Buttons.nth(4)).toHaveAttribute("aria-label", "Underline");
    await expect(row1Buttons.nth(5)).toHaveAttribute("aria-label", "Strikethrough");
    await expect(row1Buttons.nth(6)).toHaveAttribute("aria-label", "Ordered list");
    await expect(row1Buttons.nth(7)).toHaveAttribute("aria-label", "Unordered list");
    await expect(row1Buttons.nth(8)).toHaveAttribute("aria-label", "Indent");
    await expect(row1Buttons.nth(9)).toHaveAttribute("aria-label", "Outdent");

    // The heading select sits between redo and bold
    await expect(rows.nth(0).getByLabel("Headings and block styles")).toBeVisible();

    // Row 2: link, Bible link, highlighted verse, image, table, source.
    // NOTE: the image picker (a label wrapping a hidden file input) is exposed
    // as an extra unnamed button in the accessibility tree — see ticket 003.
    const row2Buttons = rows.nth(1).getByRole("button");
    await expect(row2Buttons).toHaveCount(6);
    await expect(row2Buttons.nth(0)).toHaveAttribute("aria-label", "Insert link");
    await expect(row2Buttons.nth(1)).toHaveAttribute("aria-label", "Insert Bible link");
    await expect(row2Buttons.nth(2)).toHaveAttribute("aria-label", "Add highlighted verse");
    // Unnamed image button (a11y gap, tracked in tickets/003)
    await expect(row2Buttons.nth(3)).not.toHaveAttribute("aria-label");
    await expect(row2Buttons.nth(4)).toHaveAttribute("aria-label", "Table tools");
    await expect(row2Buttons.nth(5)).toHaveAttribute(
      "aria-label",
      "View or edit HTML source",
    );

    // The image picker is a label wrapping a hidden file input
    await expect(rows.nth(1).locator('input[type="file"]')).toHaveCount(1);
    await expect(rows.nth(1).locator("label.editor-file-btn")).toBeVisible();
  });

  test("heading select offers all documented block styles", async ({ page }) => {
    const select = page.getByLabel("Headings and block styles");
    const values = await select.locator("option").evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value),
    );
    expect(values).toEqual(["h1", "h2", "h3", "p", "quote", "info", "warning", "error", "code"]);
  });
});