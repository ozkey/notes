import { test, expect, type Page } from "@playwright/test";
import {
  openEditor,
  editorContent,
  imageFileInput,
  floatingMenu,
  makeTestPng,
} from "../helpers/editor";

const insertImageAndOpenMenu = async (page: Page) => {
  await imageFileInput(page).setInputFiles(makeTestPng());
  await editorContent(page).locator("img").click();
  await expect(floatingMenu(page)).toBeVisible();
};

test.describe("Image context menu", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("opens when an image is clicked", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await expect(floatingMenu(page)).toBeVisible();
  });

  test("closes via the close button", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await floatingMenu(page).getByLabel("Close image menu").click();
    await expect(floatingMenu(page)).toBeHidden();
  });

  test("applies the small layout", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await floatingMenu(page).getByLabel("Small image size").click();
    await expect(editorContent(page).locator("img.editor-image-small")).toHaveCount(1);
  });

  test("applies the medium layout", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await floatingMenu(page).getByLabel("Medium image size").click();
    await expect(editorContent(page).locator("img.editor-image-medium")).toHaveCount(1);
  });

  test("applies the full layout", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await floatingMenu(page).getByLabel("Full width image").click();
    await expect(editorContent(page).locator("img.editor-image-full")).toHaveCount(1);
  });

  test("aligns the image left", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await floatingMenu(page).getByLabel("Wrap text left").click();
    await expect(editorContent(page).locator("img")).toHaveCSS("float", "left");
  });

  test("aligns the image center", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await floatingMenu(page).getByLabel("Align image center").click();
    await expect(editorContent(page).locator("img")).toHaveCSS("display", "block");
    await expect(editorContent(page).locator("img")).toHaveCSS("float", "none");
  });

  test("aligns the image right", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await floatingMenu(page).getByLabel("Wrap text right").click();
    await expect(editorContent(page).locator("img")).toHaveCSS("float", "right");
  });

  test("deletes the image via the delete button", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await floatingMenu(page).getByLabel("Delete image").click();
    await expect(editorContent(page).locator("img")).toHaveCount(0);
    await expect(floatingMenu(page)).toBeHidden();
  });

  test("deletes the image with the Backspace key while selected", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await editorContent(page).press("Backspace");
    await expect(editorContent(page).locator("img")).toHaveCount(0);
  });
});