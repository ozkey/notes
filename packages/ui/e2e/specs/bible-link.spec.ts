import { test, expect } from "@playwright/test";
import { openEditor, editorContent, toolbarButton, modal } from "../helpers/editor";

test.describe("Insert Bible link button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("opens the Bible link dialog", async ({ page }) => {
    await toolbarButton(page, "Insert Bible link").click();
    await expect(modal(page)).toBeVisible();
    await expect(modal(page).locator("h3")).toHaveText("Insert Bible Link");
  });

  test("lists the available Bible books", async ({ page }) => {
    await toolbarButton(page, "Insert Bible link").click();
    const bookSelect = modal(page).getByLabel("Book");
    await expect(bookSelect.locator("option", { hasText: "Matthew" })).toHaveCount(1);
    await expect(bookSelect.locator("option", { hasText: "Genesis" })).toHaveCount(1);
  });

  test("inserts a book+chapter+verse bookmark", async ({ page }) => {
    await toolbarButton(page, "Insert Bible link").click();
    await modal(page).getByLabel("Book").selectOption("Matthew");
    await modal(page).getByLabel("Chapter").fill("1");
    await modal(page).getByLabel("Verse").fill("3");
    await modal(page).getByRole("button", { name: "Insert", exact: true }).click();

    await expect(modal(page)).toBeHidden();
    await expect(editorContent(page).locator("a")).toHaveText("Matthew 1:3");
    await expect(editorContent(page).locator("a")).toHaveAttribute("href", "#Matthew:1:3");
  });

  test("inserts a book+chapter bookmark without a verse", async ({ page }) => {
    await toolbarButton(page, "Insert Bible link").click();
    await modal(page).getByLabel("Book").selectOption("John");
    await modal(page).getByLabel("Chapter").fill("3");
    await modal(page).getByRole("button", { name: "Insert", exact: true }).click();

    await expect(editorContent(page).locator("a")).toHaveText("John 3");
    await expect(editorContent(page).locator("a")).toHaveAttribute("href", "#John:3");
  });

  test("cancel closes the dialog without inserting anything", async ({ page }) => {
    await toolbarButton(page, "Insert Bible link").click();
    await modal(page).getByLabel("Book").selectOption("Matthew");
    await modal(page).getByRole("button", { name: "Cancel" }).click();

    await expect(modal(page)).toBeHidden();
    await expect(editorContent(page).locator("a")).toHaveCount(0);
  });

  test("inserting without a book does nothing", async ({ page }) => {
    await toolbarButton(page, "Insert Bible link").click();
    await modal(page).getByRole("button", { name: "Insert", exact: true }).click();

    await expect(editorContent(page).locator("a")).toHaveCount(0);
  });
});