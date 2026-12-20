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
    // Sequential insertion still works; the input also accepts several
    // files in one picker action (see the test below, ticket 004).
    await imageFileInput(page).setInputFiles(makeTestPng("one.png"));
    await imageFileInput(page).setInputFiles(makeTestPng("two.png"));
    await expect(editorContent(page).locator("img.editor-image")).toHaveCount(2);
    const alts = await editorContent(page)
      .locator("img.editor-image")
      .evaluateAll((imgs) => imgs.map((img) => img.getAttribute("alt")));
    expect(alts).toEqual(["one.png", "two.png"]);
  });

  test("allows selecting multiple files in one picker action (ticket 004)", async ({ page }) => {
    await imageFileInput(page).setInputFiles([
      makeTestPng("first.png"),
      makeTestPng("second.png"),
    ]);
    await expect(editorContent(page).locator("img.editor-image")).toHaveCount(2);
    const alts = await editorContent(page)
      .locator("img.editor-image")
      .evaluateAll((imgs) => imgs.map((img) => img.getAttribute("alt")));
    expect(alts).toEqual(["first.png", "second.png"]);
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

  test("continues after one corrupt image and inserts later valid files", async ({ page }) => {
    await imageFileInput(page).setInputFiles([
      {
        name: "broken.png",
        mimeType: "image/png",
        buffer: Buffer.from("not a png"),
      },
      makeTestPng("valid.png"),
    ]);
    await expect(editorContent(page).locator("img.editor-image")).toHaveCount(1);
    await expect(editorContent(page).locator("img.editor-image")).toHaveAttribute(
      "alt",
      "valid.png",
    );
  });

  test("repositions an existing image within the text (ticket 014)", async ({ page }) => {
    await openEditor(page, {
      value:
        '<p>before</p><p><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6fgAA" alt="move-me" class="editor-image"></p><p>after</p>',
    });
    const image = editorContent(page).locator("img");
    const target = editorContent(page).locator("p").filter({ hasText: "after" });
    await image.dragTo(target);

    await expect(editorContent(page).locator("img")).toHaveCount(1);
    await expect(
      editorContent(page).locator("p").filter({ hasText: "after" }).locator("img"),
    ).toHaveCount(1);
  });
});