import "@testing-library/jest-dom";
import React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HomeTab } from "../../components/Tabs/HomeTab";
import { renderWithContext } from "./testUtils";

describe("HomeTab", () => {
  it("renders a verse input", () => {
    renderWithContext(<HomeTab />, { lastFileSyncDate: new Date() });
    expect(
      screen.getByRole("spinbutton", { name: /verse/i }),
    ).toBeInTheDocument();
  });

  it("opens a chapter and verse when verse is provided", async () => {
    const openBibleInNewTab = jest.fn();
    renderWithContext(<HomeTab />, {
      lastFileSyncDate: new Date(),
      openBibleInNewTab,
      books: ["Genesis", "Exodus"],
      tabs: [
        {
          id: "tab-1",
          mode: "home",
          selectedBook: "Genesis",
          chapterNumber: 1,
          verseNumber: null,
          articleId: null,
          searchQuery: null,
        },
      ],
    });

    const chapterInput = screen.getByRole("spinbutton", { name: /chapter/i });
    const verseInput = screen.getByRole("spinbutton", { name: /verse/i });
    await userEvent.clear(chapterInput);
    await userEvent.type(chapterInput, "3");
    await userEvent.clear(verseInput);
    await userEvent.type(verseInput, "16");
    await userEvent.click(screen.getByText("Open"));

    expect(openBibleInNewTab).toHaveBeenCalledWith("Genesis", 3, 16);
  });

  it("opens chapter-only when verse is empty", async () => {
    const openBibleInNewTab = jest.fn();
    renderWithContext(<HomeTab />, {
      lastFileSyncDate: new Date(),
      openBibleInNewTab,
      books: ["Genesis", "Exodus"],
      tabs: [
        {
          id: "tab-1",
          mode: "home",
          selectedBook: "Genesis",
          chapterNumber: 2,
          verseNumber: null,
          articleId: null,
          searchQuery: null,
        },
      ],
    });

    const chapterInput = screen.getByRole("spinbutton", { name: /chapter/i });
    const verseInput = screen.getByRole("spinbutton", { name: /verse/i });
    await userEvent.clear(chapterInput);
    await userEvent.type(chapterInput, "4");
    await userEvent.clear(verseInput);
    await userEvent.click(screen.getByText("Open"));

    expect(openBibleInNewTab).toHaveBeenCalledWith("Genesis", 4, null);
  });

  it("sorts saved notes alphabetically and in Bible order", async () => {
    renderWithContext(<HomeTab />, {
      lastFileSyncDate: new Date(),
      notes: [
        { book: "Obadiah", chapterNumber: 1, text: "" },
        { book: "Genesis", chapterNumber: 10, text: "" },
        { book: "Genesis", chapterNumber: 2, text: "" },
        { book: "Matthew", chapterNumber: 1, text: "" },
      ],
    });

    const list = within(screen.getByRole("list"));
    const getNoteOrder = () =>
      list.getAllByRole("button").map((button) => button.textContent?.trim());

    expect(getNoteOrder()).toEqual([
      "Genesis 2",
      "Genesis 10",
      "Matthew 1",
      "Obadiah 1",
    ]);

    await userEvent.click(screen.getByRole("button", { name: "Bible order" }));

    expect(getNoteOrder()).toEqual([
      "Genesis 2",
      "Genesis 10",
      "Obadiah 1",
      "Matthew 1",
    ]);

    await userEvent.click(screen.getByRole("button", { name: "Alphabetical" }));
    expect(getNoteOrder()).toEqual([
      "Genesis 2",
      "Genesis 10",
      "Matthew 1",
      "Obadiah 1",
    ]);
  });

  it("starts article creation blank and lists articles alphabetically", () => {
    renderWithContext(<HomeTab />, {
      lastFileSyncDate: new Date(),
      articles: [
        { id: "#zulu", text: "" },
        { id: "#Alpha", text: "" },
        { id: "#beta", text: "" },
      ],
    });

    expect(screen.getByRole("textbox", { name: /article id/i })).toHaveValue(
      "",
    );
    expect(
      within(screen.getByRole("list"))
        .getAllByRole("button")
        .map((button) => button.textContent?.trim()),
    ).toEqual(["#Alpha", "#beta", "#zulu"]);
  });
});
