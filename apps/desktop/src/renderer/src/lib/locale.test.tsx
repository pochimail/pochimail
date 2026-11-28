// @vitest-environment jsdom
import { I18nProvider, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAppLocale } from "./locale.ts";
import { PageHeading } from "./screen-heading.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A screen that needs no worker: its heading is all this test reads. */
function Screen() {
  return <PageHeading title={useT()("documents.title")} />;
}

function Root() {
  return (
    <I18nProvider locale={useAppLocale()}>
      <Screen />
    </I18nProvider>
  );
}

// Guards: the OS language changing while the app runs, but the mounted screen staying in the old language.
it("re-renders a mounted screen when the OS language changes", () => {
  const languages = vi.spyOn(navigator, "languages", "get").mockReturnValue(["en-US"]);
  render(<Root />);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading.textContent).toBe("Documents");

  languages.mockReturnValue(["ja-JP"]);
  act(() => {
    window.dispatchEvent(new Event("languagechange"));
  });
  expect(screen.getByRole("heading", { level: 1 })).toBe(heading);
  expect(heading.textContent).toBe("ドキュメント");
});
