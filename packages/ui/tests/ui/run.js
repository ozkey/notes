/**
 * Browser-based UI tests for the Editor component (puppeteer-core + system Chrome).
 *
 * Usage:  yarn workspace notes-ui test:ui
 *         (or: node tests/ui/run.js after `yarn workspace notes-ui build:ui-harness`)
 *
 * The Chrome executable is located via, in order:
 *   1. $UI_TEST_CHROME_PATH
 *   2. Well-known Chrome/Edge/Chromium locations (Windows/macOS/Linux)
 */
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const puppeteer = require("puppeteer-core");

// ---------------------------------------------------------------------------
// Locate a browser
// ---------------------------------------------------------------------------
const CANDIDATES = [
  process.env.UI_TEST_CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
].filter(Boolean);

const executablePath = CANDIDATES.find((candidate) => {
  try {
    return fs.existsSync(candidate);
  } catch {
    return false;
  }
});

if (!executablePath) {
  console.error(
    "No Chrome/Edge/Chromium executable found. Set UI_TEST_CHROME_PATH to one.",
  );
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Tiny assertion framework
// ---------------------------------------------------------------------------
let passed = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failures.push(name);
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function newPage(browser, query = "") {
  const page = await browser.newPage();
  page.on("pageerror", (error) =>
    console.error("  [pageerror]", error.message),
  );
  const url = pathToFileURL(path.join(__dirname, "index.html")).href + query;
  await page.goto(url, { waitUntil: "load" });
  await page.waitForSelector(".editor-content", { timeout: 10000 });
  await page.waitForFunction("window.harness && window.harness.ready");
  return page;
}

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

/**
 * The reported bug: inserting a highlight badge (which contains a
 * contenteditable="false" span) with the caret inside a <p> placed the badge
 * OUTSIDE the paragraph as a sibling of it, breaking Enter-key handling.
 * Chrome's execCommand("insertHTML") misplaces non-editable content; the fix
 * routes such content through the Range API instead.
 */
async function scenarioBadgeStaysInsideParagraph(browser) {
  console.log("\nScenario: badge inserted with caret in <p> stays inside the <p>");
  const page = await newPage(browser);

  // Caret inside the paragraph text, after "d"
  await page.evaluate(() => window.harness.placeCaretInBlockText(0, 1));

  // Open the highlight dialog and pick verse 9 (real clicks)
  await page.click('button[title="Add highlighted verse"]');
  await page.waitForSelector(".editor-modal", { timeout: 5000 });
  const clicked = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll(".editor-modal button"));
    const target = buttons.find((b) => b.textContent.trim() === "9");
    if (!target) return false;
    target.click();
    return true;
  });
  check("verse 9 button found and clicked in highlight dialog", clicked);

  const html = await page.evaluate(() => window.harness.getEditorHtml());
  const topLevelTags = await page.evaluate(() => window.harness.topLevelTags());
  const looseText = await page.evaluate(() => window.harness.looseTopLevelText());
  const caret = await page.evaluate(() => window.harness.caretInfo());
  console.log(`    editor html: ${html}`);
  console.log(`    top-level tags: ${JSON.stringify(topLevelTags)}`);

  check(
    "no badge span is a direct child of the editor",
    !(topLevelTags || []).includes("SPAN"),
    `top-level: ${JSON.stringify(topLevelTags)}`,
  );
  check(
    "badge lives inside a paragraph",
    (html || "").includes("<p>") &&
      (await page.evaluate(
        () =>
          document.querySelectorAll(".editor-content > p .editor-highlight-badge")
            .length,
      )) === 1,
  );
  check("no loose text nodes directly under the editor", looseText === 0);
  check(
    "caret is not stranded at the editor root after insertion",
    caret && caret.atEditorRoot === false,
    JSON.stringify(caret),
  );

  await page.close();
}

/**
 * Follow-on from the bug report: with the badge correctly inside the <p>,
 * pressing Enter must keep the structure block-level (no loose inline nodes
 * at the top level).
 */
async function scenarioEnterAfterBadge(browser) {
  console.log("\nScenario: Enter after badge insertion keeps structure sane");
  const page = await newPage(browser);

  await page.evaluate(() => window.harness.placeCaretInBlockText(0, 1));
  await page.click('button[title="Add highlighted verse"]');
  await page.waitForSelector(".editor-modal", { timeout: 5000 });
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll(".editor-modal button"));
    const target = buttons.find((b) => b.textContent.trim() === "9");
    if (target) target.click();
  });

  // Real Enter keypress with the caret inside the paragraph
  await page.keyboard.press("Enter");
  await page.keyboard.type("more");

  const topLevelTags = await page.evaluate(() => window.harness.topLevelTags());
  const html = await page.evaluate(() => window.harness.getEditorHtml());
  console.log(`    after Enter+type, top-level tags: ${JSON.stringify(topLevelTags)}`);
  console.log(`    after Enter+type, html: ${html}`);

  const blockTags = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE", "UL", "OL", "TABLE", "HR", "DIV"]);
  check(
    "all top-level children are block-level after Enter",
    (topLevelTags || []).every((tag) => blockTags.has(tag)),
    JSON.stringify(topLevelTags),
  );
  check(
    "typed text landed inside a block, not at editor root",
    (html || "").includes("more"),
  );

  await page.close();
}

/**
 * Regression guard: the execCommand path (used for all editable content) must
 * still work — typing plain text into the paragraph stays inline.
 */
async function scenarioPlainTypingStillWorks(browser) {
  console.log("\nScenario: plain typing still inserts inline (execCommand path unaffected)");
  const page = await newPage(browser);

  await page.evaluate(() => window.harness.placeCaretInBlockText(0, 1));
  await page.keyboard.type("xyz");

  const html = await page.evaluate(() => window.harness.getEditorHtml());
  const topLevelTags = await page.evaluate(() => window.harness.topLevelTags());
  console.log(`    html: ${html}`);

  check("typed text merged into the existing paragraph", (html || "").includes("<p>dxyz</p>") || /<p>[^<]*xyz/.test(html || ""), html);
  check("no loose top-level nodes appeared", (topLevelTags || []).every((tag) => tag === "P"), JSON.stringify(topLevelTags));

  await page.close();
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
(async () => {
  console.log(`Using browser: ${executablePath}`);
  const browser = await puppeteer.launch({
    executablePath,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu"],
  });

  try {
    await scenarioBadgeStaysInsideParagraph(browser);
    await scenarioEnterAfterBadge(browser);
    await scenarioPlainTypingStillWorks(browser);
  } finally {
    await browser.close();
  }

  console.log(`\n${passed} checks passed, ${failures.length} failed`);
  if (failures.length > 0) {
    console.error("Failed checks:");
    for (const name of failures) console.error(`  - ${name}`);
    process.exit(1);
  }
  console.log("All UI tests passed.");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});