// @vitest-environment jsdom

// Guards: a long folder path shown in full, or shortened so that its start, its last folder or its full path is lost.
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { FolderLine, FolderPath, FolderText, shortFolder } from "./folder-control.tsx";

test.each([
  ["~/Archives/Old/Older/Scanned", "~/Archives/…/Scanned"],
  ["/Users/demo/Documents/Pochimail", "/Users/…/Pochimail"],
  ["C:\\Users\\demo\\Documents\\Pochimail", "C:\\Users\\…\\Pochimail"],
  ["C:/Users/demo/Documents/Pochimail", "C:/Users/…/Pochimail"],
  ["\\\\server\\share\\a\\b\\Scanned", "\\\\server\\share\\…\\Scanned"],
  ["\\\\server\\share\\Scanned", "\\\\server\\share\\Scanned"],
  ["C:\\", "C:\\"],
  ["C:\\Users", "C:\\Users"],
  ["~/Documents/Pochimail", "~/Documents/Pochimail"],
  ["~/Archives/Old/Scanned", "~/Archives/…/Scanned"],
  ["~/Archives/Old/Older/Scanned/", "~/Archives/…/Scanned"],
])("shortens %s to %s", (path, short) => {
  expect(shortFolder(path)).toBe(short);
});

test("a shortened folder keeps its full path on hover and for screen readers", () => {
  const path = "~/Archives/Old/Older/Scanned";
  render(<FolderText path={path} say={(folder) => `Saving to ${folder}`} />);
  expect(screen.getByTitle(path).querySelector(".sr-only")?.textContent).toBe(`Saving to ${path}`);
  expect(screen.getByText("Saving to ~/Archives/…/Scanned").getAttribute("aria-hidden")).toBe(
    "true",
  );
});

test.each([
  ["~/Archives/Old/Scanned", "~/Archives/…", "/Scanned"],
  ["~/Documents/Pochimail/", "~/Documents", "/Pochimail/"],
  ["C:\\", "", "C:\\"],
])("a folder line of %s keeps its last folder apart from its start", (path, head, tail) => {
  const { container } = render(<FolderLine path={path} />);
  const shown = [...container.querySelectorAll("[aria-hidden]")].map((part) => part.textContent);
  expect(shown).toEqual([head, tail]);
  expect(container.querySelector(".sr-only")?.textContent).toBe(path);
  expect(container.firstElementChild?.getAttribute("title")).toBe(path);
});

test.each([
  ["~/Archives/Old/Older/Scanned/", ["Archives", "…", "Scanned"]],
  ["\\\\server\\share\\a\\b\\Scanned", ["server", "share", "…", "Scanned"]],
])("the folder chips of %s run from its start to its last folder", (path, names) => {
  const { container } = render(<FolderPath folder={path} />);
  const chips = [...container.querySelectorAll("span[aria-hidden] > span")];
  expect(chips.map((chip) => chip.textContent)).toEqual(names);
  expect(container.querySelector(".sr-only")?.textContent).toBe(path);
  expect(container.firstElementChild?.getAttribute("title")).toBe(path);
});
