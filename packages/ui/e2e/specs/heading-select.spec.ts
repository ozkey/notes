import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  headingSelect,
  editorHtml,
  selectAllInEditor,
  typeInEditor,
} from "../helpers/editor";

const typeAndSelectAll = async (page: import("@playwright/test").Page, text: string) => {
  await typeInEditor(page, text);
  await selectAllInEditor(page);
};

test.describe("Heading / block style select", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("applies H1", async ({ page }) => {
    await typeAndSelectAll(page, "heading text");
    await headingSelect(page).selectOption("h1");
    await expect(editorContent(page).locator("h1")).toHaveText("heading text");
  });

  test("applies H2", async ({ page }) => {
    await typeAndSelectAll(page, "heading text");
    await headingSelect(page).selectOption("h2");
    await expect(editorContent(page).locator("h2")).toHaveText("heading text");
  });

  test("applies H3", async ({ page }) => {
    await typeAndSelectAll(page, "heading text");
    await headingSelect(page).selectOption("h3");
    await expect(editorContent(page).locator("h3")).toHaveText("heading text");
  });

  test("applies Paragraph", async ({ page }) => {
    await typeAndSelectAll(page, "paragraph text");
    await headingSelect(page).selectOption("h1");
    await headingSelect(page).selectOption("p");
    await expect(editorContent(page).locator("h1")).toHaveCount(0);
    await expect(editorContent(page)).toHaveText("paragraph text");
  });

  test("applies Quote", async ({ page }) => {
    await typeAndSelectAll(page, "quoted text");
    await headingSelect(page).selectOption("quote");
    await expect(editorContent(page).locator("blockquote")).toHaveText("quoted text");
    const html = await editorHtml(page);
    expect(html).not.toMatch(/editor-alert-/);
  });

  test("applies Info alert", async ({ page }) => {
    await typeAndSelectAll(page, "info text");
    await headingSelect(page).selectOption("info");
    await expect(
      editorContent(page).locator("blockquote.editor-alert-info"),
    ).toHaveText("info text");
  });

  test("applies Warning alert", async ({ page }) => {
    await typeAndSelectAll(page, "warning text");
    await headingSelect(page).selectOption("warning");
    await expect(
      editorContent(page).locator("blockquote.editor-alert-warning"),
    ).toHaveText("warning text");
  });

  test("applies Error alert", async ({ page }) => {
    await typeAndSelectAll(page, "error text");
    await headingSelect(page).selectOption("error");
    await expect(
      editorContent(page).locator("blockquote.editor-alert-error"),
    ).toHaveText("error text");
  });

  test("applies Code block", async ({ page }) => {
    await typeAndSelectAll(page, "const x = 1;");
    await headingSelect(page).selectOption("code");
    await expect(editorContent(page).locator("pre")).toHaveText("const x = 1;");
  });
});