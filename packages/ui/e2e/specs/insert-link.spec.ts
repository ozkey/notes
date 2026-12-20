import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  modal,
  editorHtml,
  typeInEditor,
} from "../helpers/editor";

test.describe("Insert link button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("opens the link dialog", async ({ page }) => {
    await toolbarButton(page, "Insert link").click();
    await expect(modal(page)).toBeVisible();
    await expect(modal(page).locator("h3")).toHaveText("Insert Link");
  });

  test("link dialog exposes a dialog role and named fields (ticket 012)", async ({ page }) => {
    await toolbarButton(page, "Insert link").click();
    await expect(page.getByRole("dialog", { name: "Insert Link" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Link URL" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Link text" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Insert Link" })).toBeHidden();
  });

  test("inserts a link with URL and text", async ({ page }) => {
    await toolbarButton(page, "Insert link").click();
    await modal(page).getByPlaceholder("https:// or #hash").fill("https://example.com");
    await modal(page).getByPlaceholder("Link text").fill("Example");
    await modal(page).getByRole("button", { name: "Insert" }).click();

    await expect(editorContent(page).locator("a")).toHaveText("Example");
    await expect(editorContent(page).locator("a")).toHaveAttribute(
      "href",
      "https://example.com",
    );
  });

  test("falls back to the URL as link text when text is empty", async ({ page }) => {
    await toolbarButton(page, "Insert link").click();
    await modal(page).getByPlaceholder("https:// or #hash").fill("https://example.com");
    await modal(page).getByRole("button", { name: "Insert" }).click();

    await expect(editorContent(page).locator("a")).toHaveText("https://example.com");
  });

  test("adds target=_blank when Open in new tab is checked", async ({ page }) => {
    await toolbarButton(page, "Insert link").click();
    await modal(page).getByPlaceholder("https:// or #hash").fill("https://example.com");
    await modal(page).getByLabel("Open in new tab").check();
    await modal(page).getByRole("button", { name: "Insert" }).click();

    await expect(editorContent(page).locator("a")).toHaveAttribute("target", "_blank");
  });

  test("cancel closes the dialog without inserting anything", async ({ page }) => {
    await toolbarButton(page, "Insert link").click();
    await modal(page).getByPlaceholder("https:// or #hash").fill("https://example.com");
    await modal(page).getByRole("button", { name: "Cancel" }).click();

    await expect(modal(page)).toBeHidden();
    await expect(editorContent(page).locator("a")).toHaveCount(0);
  });

  test("prefills the link text with the current selection", async ({ page }) => {
    await typeInEditor(page, "selected words");
    await editorContent(page).locator("text=selected words").click();
    // select the typed text
    await page.keyboard.press("Control+a");
    await toolbarButton(page, "Insert link").click();

    await expect(modal(page).getByPlaceholder("Link text")).toHaveValue("selected words");
  });

  test("escapes HTML in link text and rejects unsafe protocols", async ({ page }) => {
    await toolbarButton(page, "Insert link").click();
    await modal(page).getByPlaceholder("https:// or #hash").fill("javascript:alert(1)");
    await modal(page).getByPlaceholder("Link text").fill('<img src=x onerror="alert(1)">');
    await modal(page).getByRole("button", { name: "Insert" }).click();
    await expect(editorContent(page).locator("img")).toHaveCount(0);
    await expect(editorContent(page).locator("a")).toHaveCount(0);
  });

  test("escape HTML in link display text is text rather than markup", async ({ page }) => {
    await toolbarButton(page, "Insert link").click();
    await modal(page).getByPlaceholder("https:// or #hash").fill("https://example.com");
    await modal(page).getByPlaceholder("Link text").fill("<b>safe text</b>");
    await modal(page).getByRole("button", { name: "Insert" }).click();
    await expect(editorContent(page).locator("a")).toHaveText("<b>safe text</b>");
    await expect(editorContent(page).locator("a b")).toHaveCount(0);
  });
});