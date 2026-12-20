// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

type Stored = {
  readonly theme: "system" | "light" | "dark";
  readonly locale: "en" | "fr" | "ja" | null;
  readonly motion: "system" | "reduced";
  readonly scenes: boolean;
};

function fakeApp(initial: Omit<Stored, "motion" | "scenes">) {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  let stored: Stored = { motion: "system", scenes: true, ...initial };
  const updates: object[] = [];
  serveRpc(fromDomPort(port2), {
    procedures: {
      "settings.get": () => ({
        autonomy: "suggest" as const,
        capabilities: {
          "catch-what-matters": true,
          declutter: true,
          organize: true,
          "save-documents": true,
        },
        notifications: true,
        ...stored,
      }),
      "settings.update": (patch) => {
        updates.push(patch);
        stored = {
          theme: patch.theme ?? stored.theme,
          motion: patch.motion ?? stored.motion,
          scenes: patch.scenes ?? stored.scenes,
          locale: "locale" in patch ? (patch.locale ?? null) : stored.locale,
        };
        return undefined;
      },
    },
    subscriptions: { "app.events": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const open = () =>
    createAppRouter(
      { getWorkerClient: () => Promise.resolve(client) },
      { initialEntries: ["/settings"] },
    );
  return { client, router: open(), open, updates, stored: () => stored };
}

function osAppearance(initial: boolean) {
  let dark = initial;
  const listeners = new Set<() => void>();
  const query = {
    get matches() {
      return dark;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal("matchMedia", () => query);
  return (next: boolean): void => {
    dark = next;
    for (const listener of listeners) listener();
  };
}

const openSettings = (fake: ReturnType<typeof fakeApp>) =>
  render(<App workerClient={fake.client} router={fake.router} />);

const chooseTheme = async (label: "System" | "Light" | "Dark") => {
  const theme = screen.getByRole("radiogroup", { name: "Theme" });
  await userEvent.click(within(theme).getByRole("radio", { name: label }));
};

describe("appearance controller", () => {
  // Guards: a theme choice that only changes local state, or a `.dark` class nobody writes.
  it("selecting Dark writes settings.update and adds the root dark class", async () => {
    osAppearance(false);
    const fake = fakeApp({ theme: "system", locale: "en" });
    openSettings(fake);
    await screen.findByRole("heading", { level: 1, name: "Settings" });
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    await chooseTheme("Dark");

    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
    expect(fake.updates).toContainEqual({ theme: "dark" });
    expect(fake.stored().theme).toBe("dark");
  });

  // Guards: a "System" choice that keeps following a stale OS value after the OS changes.
  it("System resumes OS changes after a fixed theme", async () => {
    const changeOS = osAppearance(false);
    const fake = fakeApp({ theme: "system", locale: "en" });
    openSettings(fake);
    await screen.findByRole("radiogroup", { name: "Theme" });

    await chooseTheme("Dark");
    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
    changeOS(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    await chooseTheme("System");
    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
    changeOS(false);
    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(false));
  });

  // Guards: a mounted screen staying in the old language when the OS language changes.
  it("re-renders a mounted screen when the OS language changes", async () => {
    const languages = vi.spyOn(navigator, "languages", "get").mockReturnValue(["en-US"]);
    const fake = fakeApp({ theme: "system", locale: null });
    openSettings(fake);
    const heading = await screen.findByRole("heading", { level: 1, name: "Settings" });

    languages.mockReturnValue(["fr-FR"]);
    act(() => {
      window.dispatchEvent(new Event("languagechange"));
    });
    expect(screen.getByRole("heading", { level: 1 })).toBe(heading);
    expect(heading.textContent).toBe("Réglages");
  });

  // Guards: a Settings theme control that is reachable by mouse but not by keyboard or name.
  it("changes the theme with the keyboard and writes the choice", async () => {
    osAppearance(false);
    const fake = fakeApp({ theme: "system", locale: "en" });
    openSettings(fake);
    await screen.findByRole("heading", { level: 1, name: "Settings" });

    screen.getByRole("radio", { name: "Dark" }).focus();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Dark");
    await userEvent.keyboard(" ");

    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
    expect(fake.updates).toContainEqual({ theme: "dark" });
  });

  // Guards: a language selection that changes the icon but never reaches the worker or the screen.
  it("selecting a language writes settings.update and re-renders the screen", async () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["en-US"]);
    const fake = fakeApp({ theme: "system", locale: null });
    openSettings(fake);
    await screen.findByRole("heading", { level: 1, name: "Settings" });

    await userEvent.click(screen.getByRole("button", { name: /^Language/ }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "Français" }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Réglages"),
    );
    expect(fake.updates).toContainEqual({ locale: "fr" });
    expect(fake.stored().locale).toBe("fr");
  });

  // Guards: an explicit English choice on a non-English OS reverting to the OS on remount (the saved default is not "never chosen").
  it("keeps an explicit English choice across provider remount on a non-English OS", async () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-FR"]);
    const fake = fakeApp({ theme: "system", locale: null });
    const view = openSettings(fake);
    await screen.findByRole("heading", { level: 1, name: "Réglages" });

    await userEvent.click(screen.getByRole("button", { name: /^Langue/ }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "English" }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Settings"),
    );
    expect(fake.stored().locale).toBe("en");

    view.unmount();
    openSettings({ ...fake, router: fake.open() });

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Settings"),
    );
    expect(fake.stored().locale).toBe("en");
  });

  // Guards: choosing Reduced leaving motion on.
  it("Reduced turns motion off app-wide, keeps Pochi breathing, and is kept", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const fake = fakeApp({ theme: "system", locale: "en" });
    const view = openSettings(fake);
    const motion = await screen.findByRole("radiogroup", { name: "Motion" });
    expect(screen.getByText("Follows your system’s reduced motion setting")).toBeTruthy();
    expect(document.documentElement.hasAttribute("data-animations")).toBe(false);

    await userEvent.click(within(motion).getByRole("radio", { name: "Reduced" }));

    await waitFor(() =>
      expect(document.documentElement.getAttribute("data-animations")).toBe("off"),
    );
    const pochi = document.querySelector<HTMLElement>('[data-slot="mascot"]');
    expect(pochi?.dataset.animated).toBe("false");
    expect(pochi?.querySelector(".animate-pochi-breathe")).not.toBeNull();
    expect(fake.updates).toContainEqual({ motion: "reduced" });

    view.unmount();
    openSettings({ ...fake, router: fake.open() });
    const again = await screen.findByRole("radiogroup", { name: "Motion" });
    await waitFor(() =>
      expect(within(again).getByRole("radio", { name: "Reduced" }).ariaChecked).toBe("true"),
    );
    expect(document.documentElement.getAttribute("data-animations")).toBe("off");
  });

  // Guards: Scenes turned off in Settings coming back on after a restart, or turning motion off with it.
  it("Scenes Off is saved and kept, and leaves Motion alone", async () => {
    osAppearance(false);
    const fake = fakeApp({ theme: "system", locale: "en" });
    const view = openSettings(fake);
    const scenes = await screen.findByRole("switch", { name: "Scenes" });
    expect(scenes.getAttribute("aria-checked")).toBe("true");
    expect(scenes.getAttribute("aria-describedby")).toBe("settings-scenes-hint");

    scenes.focus();
    await userEvent.keyboard(" ");

    await waitFor(() => expect(fake.updates).toContainEqual({ scenes: false }));
    expect(fake.stored()).toMatchObject({ scenes: false, motion: "system" });
    expect(document.documentElement.hasAttribute("data-animations")).toBe(false);

    view.unmount();
    openSettings({ ...fake, router: fake.open() });
    const again = await screen.findByRole("switch", { name: "Scenes" });
    await waitFor(() => expect(again.getAttribute("aria-checked")).toBe("false"));
  });
});
