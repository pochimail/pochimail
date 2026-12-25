// @vitest-environment jsdom

// Guards: a long folder path shown in full, or shortened so that its start, its last folder or its full path is lost.
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { FolderText, shortFolder } from "./folder-control.tsx";

test.each([
  ["~/Archives/Old/Older/Scanned", "~/Archives/…/Scanned"],
  ["/Users/demo/Documents/Pochimail", "/Users/…/Pochimail"],
  ["C:\\Users\\demo\\Documents\\Pochimail", "C:\\Users\\…\\Pochimail"],
  ["~/Documents/Pochimail", "~/Documents/Pochimail"],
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
