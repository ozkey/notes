import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  sourceArea,
  changeOutput,
} from "../helpers/editor";

test.describe("Source mode button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page, { value: "<p>hello <b>world</b></p>" });
  });

  test("shows the HTML source in a textarea", async ({ page }) => {
    await toolbarButton(page, "View or edit HTML source").click();
    await expect(sourceArea(page)).toBeVisible();
    await expect(sourceArea(page)).toHaveValue("<p>hello <b>world</b></p>");
    await expect(editorContent(page)).toBeHidden();
  });

  test("button label switches to Apply source while editing", async ({ page }) => {
    await toolbarButton(page, "View or edit HTML source").click();
    await expect(toolbarButton(page, "Apply source")).toBeVisible();
  });

  test("applying the source updates the rendered editor", async ({ page }) => {
    await toolbarButton(page, "View or edit HTML source").click();
    await sourceArea(page).fill("<p>updated <i>content</i></p>");
    await toolbarButton(page, "Apply source").click();

    await expect(editorContent(page)).toBeVisible();
    await expect(editorContent(page)).toHaveText("updated content");
    await expect(editorContent(page).locator("i")).toHaveText("content");
    await expect(changeOutput(page)).toContainText(
      "<p>updated <i>content</i></p>",
    );
  });

  test("toggling back and forth preserves the content", async ({ page }) => {
    await toolbarButton(page, "View or edit HTML source").click();
    await toolbarButton(page, "Apply source").click();
    await toolbarButton(page, "View or edit HTML source").click();

    await expect(sourceArea(page)).toHaveValue("<p>hello <b>world</b></p>");
  });
});