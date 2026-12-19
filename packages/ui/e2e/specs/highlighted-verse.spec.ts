import { test, expect, type Page } from "@playwright/test";
import {
  openEditor,
  editorContent,
  toolbarButton,
  modal,
  editorHtml,
} from "../helpers/editor";

const BADGE_3 =
  '<span class="editor-highlight-badge" data-color="white" contenteditable="false">3</span>';

/** Opens the verse dialog and picks verse 3. */
const insertVerse3 = async (page: Page) => {
  await toolbarButton(page, "Add highlighted verse").click();
  await modal(page).getByRole("button", { name: "3", exact: true }).click();
  await expect(modal(page)).toBeHidden();
};

test.describe("Add highlighted verse button", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page, { mode: "bible" });
  });

  test("opens the verse selection dialog", async ({ page }) => {
    await toolbarButton(page, "Add highlighted verse").click();
    await expect(modal(page)).toBeVisible();
    await expect(modal(page).locator("h3")).toHaveText("Select Verse to Insert");
  });

  test("shows a button for every verse in the chapter", async ({ page }) => {
    await toolbarButton(page, "Add highlighted verse").click();
    // The fixture provides Matthew chapter 1 with 10 verses
    for (let verse = 1; verse <= 10; verse += 1) {
      await expect(
        modal(page).getByRole("button", { name: String(verse), exact: true }),
      ).toBeVisible();
    }
  });

  test("inserts a highlight badge when a verse is selected", async ({ page }) => {
    await toolbarButton(page, "Add highlighted verse").click();
    await modal(page).getByRole("button", { name: "3", exact: true }).click();

    await expect(modal(page)).toBeHidden();
    await expect(editorContent(page).locator(".editor-highlight-badge")).toHaveText("3");
  });

  test("cancel closes the dialog without inserting a badge", async ({ page }) => {
    await toolbarButton(page, "Add highlighted verse").click();
    await modal(page).getByRole("button", { name: "Cancel" }).click();

    await expect(modal(page)).toBeHidden();
    await expect(editorContent(page).locator(".editor-highlight-badge")).toHaveCount(0);
  });

  test("shows an empty state when there are no verses", async ({ page }) => {
    // notes mode has no bible text loaded
    await page.goto("/");
    await expect(page.locator(".editor-content")).toBeAttached();
    await toolbarButton(page, "Add highlighted verse").click();
    await expect(modal(page)).toContainText("No verses available");
  });
});

test.describe("highlighted verse insertion position", () => {
  test("inserts the badge inside the paragraph at the caret while typing", async ({
    page,
  }) => {
    await openEditor(page, { mode: "bible" });
    await editorContent(page).click();
    await page.keyboard.type("Hello");
    await insertVerse3(page);
    // The badge must land inside the paragraph at the caret, not as a stray
    // sibling of the paragraph (ticket 001, problem 1). The separator uses
    // non-breaking spaces so Chrome cannot collapse them (ticket 007).
    await expect(editorHtml(page)).resolves.toEqual(`<p>Hello${BADGE_3}&nbsp;-&nbsp;</p>`);
  });

  test("inserts the badge inside the paragraph of an empty editor", async ({
    page,
  }) => {
    await openEditor(page, { mode: "bible" });
    await editorContent(page).click();
    await insertVerse3(page);
    await expect(editorHtml(page)).resolves.toEqual(`<p>${BADGE_3}&nbsp;-&nbsp;</p>`);
  });

  test("inserts the badge at the start of existing text", async ({ page }) => {
    await openEditor(page, { mode: "bible", value: "<p>Existing text</p>" });
    await editorContent(page).click();
    await page.keyboard.press("Home");
    await insertVerse3(page);
    // The separator spaces survive even at the block start (ticket 007).
    await expect(editorHtml(page)).resolves.toEqual(
      `<p>${BADGE_3}&nbsp;- Existing text</p>`,
    );
  });

  test("inserts the badge at the caret in the middle of text", async ({
    page,
  }) => {
    await openEditor(page, { mode: "bible" });
    await editorContent(page).click();
    await page.keyboard.type("Hello");
    await page.keyboard.press("Home");
    await page.keyboard.type("XX ");
    await insertVerse3(page);
    await expect(editorHtml(page)).resolves.toEqual(
      `<p>XX&nbsp;${BADGE_3}&nbsp;-&nbsp;Hello</p>`,
    );
  });

  test("keeps the badge inside the first paragraph of a multi-paragraph document", async ({
    page,
  }) => {
    await openEditor(page, { mode: "bible", value: "<p>One</p><p>Two</p>" });
    await editorContent(page).locator("p").first().click();
    await page.keyboard.press("End");
    await insertVerse3(page);
    await expect(editorHtml(page)).resolves.toEqual(
      `<p>One${BADGE_3}&nbsp;-&nbsp;</p><p>Two</p>`,
    );
  });

  test("moves the caret to a new paragraph when Enter follows a badge", async ({
    page,
  }) => {
    await openEditor(page, { mode: "bible" });
    await editorContent(page).click();
    await page.keyboard.type("Hello");
    await insertVerse3(page);
    await page.keyboard.press("Enter");
    await page.keyboard.type("World");
    await page.keyboard.press("Enter");
    await page.keyboard.type("More");
    // Each Enter must move the caret into a fresh paragraph (ticket 001,
    // problem 2) instead of leaving the caret behind.
    await expect(editorHtml(page)).resolves.toEqual(
      `<p>Hello${BADGE_3}&nbsp;-&nbsp;</p><p>World</p><p>More</p>`,
    );
  });

  test("undo removes an inserted badge", async ({ page }) => {
    await openEditor(page, { mode: "bible" });
    await editorContent(page).click();
    await page.keyboard.type("Hello");
    await insertVerse3(page);
    await toolbarButton(page, "Undo").click();
    await expect(editorHtml(page)).resolves.toEqual("<p>Hello</p>");
  });

  test("redo re-inserts the badge inside the paragraph, leaving no caret marker (ticket 006)", async ({
    page,
  }) => {
    await openEditor(page, { mode: "bible" });
    await editorContent(page).click();
    await page.keyboard.type("Hello");
    await insertVerse3(page);
    await expect(editorHtml(page)).resolves.toEqual(`<p>Hello${BADGE_3}&nbsp;-&nbsp;</p>`);

    // Undo removes the badge cleanly...
    await toolbarButton(page, "Undo").click();
    await expect(editorHtml(page)).resolves.toEqual("<p>Hello</p>");

    // ...and Redo must re-apply the insertion exactly as the original
    // insert produced it: the badge inline inside the paragraph, with no
    // stray #editor-caret-marker left in the DOM (ticket 006).
    await toolbarButton(page, "Redo").click();
    await expect(editorHtml(page)).resolves.toEqual(`<p>Hello${BADGE_3}&nbsp;-&nbsp;</p>`);
    await expect(
      editorContent(page).locator("#editor-caret-marker"),
    ).toHaveCount(0);
  });
});