import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  imageFileInput,
  floatingMenu,
  changeOutput,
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
    const src = `data:image/png;base64,${makeTestPng().buffer.toString("base64")}`;
    await openEditor(page, {
      value: `<p><img src="${src}" class="editor-image" style="width: 120px; height: auto"></p>`,
    });
    const image = editorContent(page).locator("img");
    await image.click();
    const handle = page.getByLabel("Drag to resize image");
    const dragHandle = async (deltaX: number) => {
      const box = await handle.boundingBox();
      expect(box).not.toBeNull();
      const x = box!.x + box!.width / 2;
      const y = box!.y + box!.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + deltaX, y, { steps: 5 });
      await page.mouse.up();
    };

    await dragHandle(60);
    await expect(image).toHaveCSS("width", "180px");
    await expect(changeOutput(page)).toContainText("width: 180px");

    await dragHandle(-200);
    await expect(image).toHaveCSS("width", "80px");
    await expect(changeOutput(page)).toContainText("width: 80px");

    await floatingMenu(page).getByLabel("Close image menu").click();
    await image.click();
    await expect(image).toHaveCSS("width", "80px");
  });

  test("hides when the image menu is closed", async ({ page }) => {
    await imageFileInput(page).setInputFiles(makeTestPng());
    await editorContent(page).locator("img").click();
    await expect(page.locator(".editor-image-resize-overlay")).toBeVisible();

    await floatingMenu(page).getByLabel("Close image menu").click();
    await expect(page.locator(".editor-image-resize-overlay")).toBeHidden();
  });
});