import { Mascot, MascotProvider } from "@pochimail/ui/components/mascot";
import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { Toaster, undoToast } from "@pochimail/ui/components/sonner";
import { StatusStrip } from "@pochimail/ui/components/status-strip";
import { t } from "@pochimail/ui/i18n/format.ts";
import { I18nProvider } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

describe("MotionProvider", () => {
  // Guards: Animations off leaking to the rest of the app after the provider unmounts (or never being applied to CSS-only motion).
  it("sets data-animations=off on the document and clears it on unmount", () => {
    const { unmount } = render(<MotionProvider animations={false}>x</MotionProvider>);
    expect(document.documentElement.getAttribute("data-animations")).toBe("off");
    unmount();
    expect(document.documentElement.hasAttribute("data-animations")).toBe(false);
  });

  // Guards: two writers for the Animations setting, so a nested MascotProvider keeps Pochi moving while Animations is off.
  it("holds Pochi still even inside a MascotProvider", () => {
    const html = renderToStaticMarkup(
      <MotionProvider animations={false}>
        <MascotProvider>
          <Mascot pose="idle" />
        </MascotProvider>
      </MotionProvider>,
    );
    expect(html).not.toMatch(/animate-pochi-(blink|found|glance|nod|tilt)/);
    expect(html).toContain('data-animated="false"');
  });
});

describe("with motion on", () => {
  // Guards: a loading skeleton, or a new finding, moving on screen.
  it("shows a skeleton and a new finding without moving them", () => {
    render(
      <>
        <Skeleton />
        <StatusStrip progress={10} headline="h" status="Labeled 1" />
      </>,
    );
    expect(document.querySelector("[data-slot=skeleton]")?.className).not.toContain("animate-");
    expect(screen.getByText("Labeled 1").className).not.toContain("animate-");
  });

  // Guards: Undo firing twice or no toast shown after a cleanup.
  it("undoToast shows the message and runs Undo once", async () => {
    const onUndo = vi.fn();
    render(<Toaster theme="dark" />);
    act(() => {
      undoToast("24 emails archived", onUndo);
    });
    const undo = await screen.findByRole("button", { name: t("action.undo") });
    await userEvent.dblClick(undo);
    expect(screen.getByText("24 emails archived")).toBeTruthy();
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  // Guards: an open undo toast keeping the old language after the language changes.
  it("an open undo toast follows a language change", async () => {
    const ui = (locale: "en" | "fr") => (
      <I18nProvider locale={locale}>
        <Toaster theme="dark" />
      </I18nProvider>
    );
    const { rerender } = render(ui("en"));
    act(() => {
      undoToast("24 emails archived", vi.fn());
    });
    await screen.findAllByRole("button", { name: "Undo" });
    rerender(ui("fr"));
    expect((await screen.findAllByRole("button", { name: "Annuler" })).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole("button", { name: "Undo" })).toEqual([]);
  });
});
