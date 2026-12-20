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

  test("stays centered in the editor for images at different positions and after resizing", async ({ page }) => {
    const src = `data:image/png;base64,${makeTestPng().buffer.toString("base64")}`;
    await openEditor(page, {
      value: `<p><img src="${src}" style="width: 40px; display: block"></p><p><img src="${src}" style="width: 40px; display: block; margin-left: auto"></p>`,
    });

    const images = editorContent(page).locator("img");
    const expectCentered = async () => {
      const editor = await editorContent(page).boundingBox();
      const menu = await floatingMenu(page).boundingBox();
      expect(editor).not.toBeNull();
      expect(menu).not.toBeNull();
      expect(
        Math.abs(menu!.x + menu!.width / 2 - (editor!.x + editor!.width / 2)),
      ).toBeLessThan(1);
    };

    for (const index of [0, 1]) {
      await images.nth(index).click();
      await expectCentered();
      const image = await images.nth(index).boundingBox();
      const menu = await floatingMenu(page).boundingBox();
      expect(Math.abs(menu!.y - (image!.y + image!.height + 6))).toBeLessThan(1);
    }

    await page.setViewportSize({ width: 900, height: 720 });
    await expectCentered();
  });

  test("closes via the close button", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await floatingMenu(page).getByLabel("Close image menu").click();
    await expect(floatingMenu(page)).toBeHidden();
  });

  test("does not show image size presets", async ({ page }) => {
    await insertImageAndOpenMenu(page);
    await expect(floatingMenu(page).getByLabel("Small image size")).toHaveCount(0);
    await expect(floatingMenu(page).getByLabel("Medium image size")).toHaveCount(0);
    await expect(floatingMenu(page).getByLabel("Full width image")).toHaveCount(0);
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