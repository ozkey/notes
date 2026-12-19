import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  imageFileInput,
  floatingMenu,
  makeTestPng,
} from "../helpers/editor";

test.describe("Image resize handle", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("appears when an image is clicked", async ({ page }) => {
    await imageFileInput(page).setInputFiles(makeTestPng());
    await editorContent(page).locator("img").click();
    await expect(page.locator(".editor-image-resize-overlay")).toBeVisible();
    await expect(page.getByLabel("Drag to resize image")).toBeVisible();
  });

  test("resizes the image when the handle is dragged", async ({ page }) => {
    await imageFileInput(page).setInputFiles(makeTestPng());
    await editorContent(page).locator("img").click();

    const image = editorContent(page).locator("img");
    const before = await image.boundingBox();
    expect(before).not.toBeNull();

    const handle = page.getByLabel("Drag to resize image");
    const handleBox = await handle.boundingBox();
    expect(handleBox).not.toBeNull();

    await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox!.x + 120, handleBox!.y + handleBox!.height / 2, { steps: 5 });
    await page.mouse.up();

    const after = await image.boundingBox();
    expect(after).not.toBeNull();
    expect(after!.width).toBeGreaterThan(before!.width);
  });

  test("hides when the image menu is closed", async ({ page }) => {
    await imageFileInput(page).setInputFiles(makeTestPng());
    await editorContent(page).locator("img").click();
    await expect(page.locator(".editor-image-resize-overlay")).toBeVisible();

    await floatingMenu(page).getByLabel("Close image menu").click();
    await expect(page.locator(".editor-image-resize-overlay")).toBeHidden();
  });
});