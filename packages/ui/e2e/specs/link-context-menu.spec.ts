import { test, expect } from "@playwright/test";
import { openEditor, editorContent, floatingMenu } from "../helpers/editor";

const REGULAR_LINK_HTML =
  '<p><a href="https://example.com">example link</a></p>';
const BIBLE_LINK_HTML = '<p><a href="#Matthew:1:3">Matthew 1:3</a></p>';

test.describe("Link context menu", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page, { value: REGULAR_LINK_HTML });
  });

  test("opens when a link is clicked", async ({ page }) => {
    await editorContent(page).locator("a").click();
    await expect(floatingMenu(page)).toBeVisible();
  });

  test("shows Open, Remove and Edit Link for a regular link", async ({ page }) => {
    await editorContent(page).locator("a").click();
    await expect(floatingMenu(page).getByRole("button", { name: "Open" })).toBeVisible();
    await expect(floatingMenu(page).getByRole("button", { name: "Remove" })).toBeVisible();
    await expect(floatingMenu(page).getByRole("button", { name: "Edit Link", exact: true })).toBeVisible();
    await expect(floatingMenu(page).getByRole("button", { name: "Edit Link (Bible/Article)" })).toBeHidden();
  });

  test("shows the Bible edit option for a Bible link", async ({ page }) => {
    await openEditor(page, { value: BIBLE_LINK_HTML });
    await editorContent(page).locator("a").click();
    await expect(
      floatingMenu(page).getByRole("button", { name: "Edit Link (Bible/Article)" }),
    ).toBeVisible();
  });

  test("Remove unwraps the link and keeps the text", async ({ page }) => {
    await editorContent(page).locator("a").click();
    await floatingMenu(page).getByRole("button", { name: "Remove" }).click();

    await expect(editorContent(page).locator("a")).toHaveCount(0);
    await expect(editorContent(page)).toHaveText("example link");
  });

  test("Remove can be undone (ticket 011)", async ({ page }) => {
    await editorContent(page).locator("a").click();
    await floatingMenu(page).getByRole("button", { name: "Remove" }).click();
    await editorContent(page).click();
    await page.keyboard.press("Control+z");
    await expect(editorContent(page).locator("a")).toHaveAttribute(
      "href",
      "https://example.com",
    );
  });

  test("Edit Link opens a prefilled dialog and saves changes", async ({ page }) => {
    await editorContent(page).locator("a").click();
    await floatingMenu(page).getByRole("button", { name: "Edit Link", exact: true }).click();

    const dialog = page.locator(".editor-modal");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("h3")).toHaveText("Edit Link");
    await expect(dialog.getByPlaceholder("https:// or #hash")).toHaveValue("https://example.com");
    await expect(dialog.getByPlaceholder("Link text")).toHaveValue("example link");

    await dialog.getByPlaceholder("https:// or #hash").fill("https://changed.com");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(editorContent(page).locator("a")).toHaveAttribute("href", "https://changed.com");
  });

  test("Open navigates to an external link in a new tab", async ({ page }) => {
    const popupPromise = page.waitForEvent("popup");
    await editorContent(page).locator("a").click();
    await floatingMenu(page).getByRole("button", { name: "Open" }).click();
    const popup = await popupPromise;
    expect(await popup.evaluate(() => window.opener)).toBeNull();
    await popup.close();
  });
});