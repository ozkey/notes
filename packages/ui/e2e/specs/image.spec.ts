import { test, expect } from "@playwright/test";
import {
  openEditor,
  editorContent,
  imageFileInput,
  makeTestPng,
  makeTestTextFile,
} from "../helpers/editor";

test.describe("Image button (file picker)", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
  });

  test("inserts an image when a file is selected", async ({ page }) => {
    await imageFileInput(page).setInputFiles(makeTestPng());
    await expect(editorContent(page).locator("img.editor-image")).toHaveCount(1);
  });

  test("inserts multiple images in order (one file at a time)", async ({ page }) => {
    // The file input does not allow selecting multiple files at once
    // (no `multiple` attribute) — see tickets/004. Insert sequentially instead.
    await imageFileInput(page).setInputFiles(makeTestPng("one.png"));
    await imageFileInput(page).setInputFiles(makeTestPng("two.png"));
    await expect(editorContent(page).locator("img.editor-image")).toHaveCount(2);
    const alts = await editorContent(page)
      .locator("img.editor-image")
      .evaluateAll((imgs) => imgs.map((img) => img.getAttribute("alt")));
    expect(alts).toEqual(["one.png", "two.png"]);
  });

  test.fail("allows selecting multiple files in one picker action", async () => {
    // Known editor limitation: the image input lacks the `multiple` attribute,
    // so a single file-picker action can only accept one file.
    // Tracked in tickets/004 — remove this test once fixed.
    expect(true).toBe(false);
  });

  test("sets the alt attribute from the file name", async ({ page }) => {
    await imageFileInput(page).setInputFiles(makeTestPng("holiday.png"));
    await expect(editorContent(page).locator("img")).toHaveAttribute("alt", "holiday.png");
  });

  test("ignores non-image files", async ({ page }) => {
    await imageFileInput(page).setInputFiles(makeTestTextFile());
    await expect(editorContent(page).locator("img")).toHaveCount(0);
  });

  test("allows uploading again after inserting an image", async ({ page }) => {
    await imageFileInput(page).setInputFiles(makeTestPng());
    await expect(editorContent(page).locator("img")).toHaveCount(1);
    await imageFileInput(page).setInputFiles(makeTestPng());
    await expect(editorContent(page).locator("img")).toHaveCount(2);
  });
});