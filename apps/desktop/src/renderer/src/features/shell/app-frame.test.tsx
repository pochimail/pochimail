// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Counts = OutputOf<"mailbox.types">;
const zero: Counts = {
  personal: 0,
  transactional: 0,
  notification: 0,
  newsletter: 0,
  promotion: 0,
};
const TOPICS = ["Job search", "Kindergarten"];
const topicsByAccount: Record<string, Record<string, number>> = {
  a1: { "Job search": 214, Kindergarten: 3 },
  a2: { "Job search": 6 },
};
const mailboxes: Record<string, Counts> = {
  a1: { ...zero, notification: 10, newsletter: 5 },
  a2: { ...zero, notification: 2, transactional: 3 },
};

const line = (emails: number) => ({
  emails,
  senders: emails === 0 ? 0 : 1,
  unsubscribable: 0,
  sizeBytes: null,
  archivableSenders: emails === 0 ? 0 : 1,
  archivableEmails: emails,
  archivableBytes: null,
});

const setWindowTheme = vi.fn(async (_theme: "light" | "dark") => undefined);

const setup = (
  initialPath = "/overview",
  theme: "system" | "light" | "dark" = "system",
  needsReauth: OutputOf<"app.state">["needsReauth"] = [],
) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const listeners: ((event: EventOf<"app.events">) => void)[] = [];
  const state = {
    mailboxes: structuredClone(mailboxes),
    emit: (event: EventOf<"app.events">) => {
      for (const emit of listeners) emit(event);
    },
    emitters: [] as ((event: EventOf<"scan.progress">) => void)[],
    progress: (event: EventOf<"scan.progress">) => {
      for (const emit of state.emitters) emit(event);
    },
  };
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth }),
      "accounts.list": () => [
        { id: "a1", provider: "gmail" as const, displayName: "ann@example.test" },
        { id: "a2", provider: "graph" as const, displayName: "ann@work.example.test" },
      ],
      "mailbox.unclassified": () => 0,
      "mailbox.types": ({ accountIds }) => {
        const sum: Counts = { ...zero };
        for (const id of accountIds)
          for (const [key, n] of Object.entries(state.mailboxes[id] ?? zero))
            sum[key as keyof Counts] += n;
        return sum;
      },
      "review.section": ({ accountIds, type }) => {
        const sure = accountIds.reduce(
          (n, id) => n + (state.mailboxes[id]?.[type as keyof Counts] ?? 0),
          0,
        );
        return { sure: line(sure), call: line(0), kept: line(0), protected: line(0) };
      },
      "documents.kinds": () => ({
        kinds: [],
        fallback: null,
        folders: { default: null, kinds: {} },
        unread: 0,
        unreachable: null,
      }),
      "mailbox.topics": ({ accountIds }) => {
        return TOPICS.map((name) => ({
          id: `top_${name}`,
          name,
          count: accountIds.reduce((n, id) => n + (topicsByAccount[id]?.[name] ?? 0), 0),
        }));
      },
      "overview.get": () => ({
        scanned: 0,
        toReview: 0,
        waiting: 0,
        deadlines: 0,
        important: 0,
        oldestWaitingDays: 0,
        figures: {
          archived: 0,
          savedCount: 0,
          savedSize: 0,
          deletableSize: 0,
          unsubscribed: 0,
          totalSize: 0,
          mailboxSize: 0,
        },
      }),
      "scan.status": () => [],
      "digest.get": () => ({
        ready: true,
        itemCount: 0,
        archived: 0,
        saved: 0,
        unsubscribed: 0,
        generatedAt: "2026-12-01T10:00:00.000Z",
      }),
      "settings.get": () => ({
        notifications: true,
        theme,
      }),
    },
    subscriptions: {
      "app.events": (_input, emit) => {
        listeners.push(emit);
        return undefined;
      },
      "scan.progress": (_input, emit) => {
        state.emitters.push(emit);
        return () => {
          state.emitters = state.emitters.filter((current) => current !== emit);
        };
      },
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [initialPath] },
  );
  render(<App workerClient={client} router={router} setWindowTheme={setWindowTheme} />);
  return state;
};

const sidebar = async () =>
  within(await screen.findByRole("navigation", { name: "Main navigation" }));

const brandMascot = async () =>
  (await screen.findByText("Pochimail")).parentElement?.querySelector('[data-slot="mascot"]');

describe("Pochi in the signed-in shell", () => {
  it("keeps one small Pochi beside the brand (guards losing Pochi after Setup)", async () => {
    setup();
    const mascot = await brandMascot();
    expect(mascot).not.toBeNull();
    expect(mascot?.className).toContain("w-7");
  });

  // Guards: a theme-blind mascot, a light Pochi drawn on the dark sidebar.
  it("carries a baked still for each theme", async () => {
    setup("/overview", "dark");
    const stills = (await brandMascot())?.querySelectorAll('[data-slot="pochi-still"]') ?? [];
    expect([...stills].map((still) => still.getAttribute("class"))).toEqual([
      expect.stringContaining("dark:hidden"),
      expect.stringContaining("hidden dark:block"),
    ]);
  });

  // Guards: a second Pochi acting in the sidebar while the Documents header already carries him.
  it("keeps the logo at rest on Documents: the page header carries Pochi", async () => {
    setup("/documents");
    const mascot = await brandMascot();
    expect(mascot?.getAttribute("data-pose")).toBe("idle");
  });
});

const slotClasses = (name: string): string[] => [
  ...(document.querySelector(`[data-slot="${name}"]`)?.classList ?? []),
];

const withViewportHeight = (height: number) => {
  const original = window.innerHeight;
  Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
  return () =>
    Object.defineProperty(window, "innerHeight", { configurable: true, value: original });
};

describe("app frame", () => {
  it.each([560, 760])(
    "keeps the shell inside a %ipx viewport (guards a clipped screen and sidebar)",
    async (height) => {
      // Guards: a shell with no definite viewport height, so the main screen or sidebar footer is cut off.
      const restoreHeight = withViewportHeight(height);
      try {
        setup();
        await sidebar();
        expect(slotClasses("app-viewport")).toEqual(
          expect.arrayContaining(["h-dvh", "min-h-0", "w-full"]),
        );
        expect(slotClasses("sidebar-provider")).toEqual(
          expect.arrayContaining(["h-full", "min-h-0"]),
        );
        expect(slotClasses("sidebar-layout")).toEqual(
          expect.arrayContaining(["h-full", "min-h-0"]),
        );
        expect(slotClasses("sidebar-content")).toEqual(
          expect.arrayContaining(["min-h-0", "overflow-y-auto"]),
        );
        expect(slotClasses("sidebar-inset")).toEqual(
          expect.arrayContaining(["min-h-0", "overflow-y-auto"]),
        );
      } finally {
        restoreHeight();
      }
    },
  );

  const cleanUp = (nav: ReturnType<typeof within>): HTMLElement =>
    nav.getByRole("link", { name: /^Clean up(, empty)?[\d,]*$/ });

  // Guards: a sidebar that looks broken when a new account has nothing to clear, or a 0 dimmed below readable contrast.
  it("keeps one Clean up entry with nothing to clear, its icon muted and named empty", async () => {
    const state = setup();
    state.mailboxes.a1 = { ...zero };
    state.mailboxes.a2 = { ...zero };
    const nav = await sidebar();
    await waitFor(() => expect(cleanUp(nav).getAttribute("aria-label")).toBe("Clean up, empty"));
    const [icon, label, badge] = Array.from(cleanUp(nav).children);
    expect(icon?.getAttribute("class")).toMatch(/(^|\s)opacity-60(\s|$)/);
    expect(label?.getAttribute("class")).not.toMatch(/opacity-60/);
    expect(badge?.textContent).toBe("0");
    expect(nav.queryByRole("link", { name: /Alert emails|Newsletters|Promotions/ })).toBeNull();
  });

  // Guards: a sidebar count that differs from the figure the Clean up page shows, during a scan or after it.
  it("counts what the Clean up page clears, and both move together as the scan reads", async () => {
    const state = setup("/cleanup");
    const nav = await sidebar();
    await screen.findByText("17 emails to clear");
    expect(cleanUp(nav).textContent).toBe("Clean up17");

    await waitFor(() => expect(state.emitters.length).toBeGreaterThan(0));
    state.mailboxes.a1 = { ...zero, notification: 10, newsletter: 5, promotion: 4 };
    state.progress({ accountId: "a1", phase: "classifying", processed: 4, total: 100 });
    await screen.findByText("21 emails to clear");
    expect(cleanUp(nav).textContent).toBe("Clean up21");
  });

  // Guards: a sidebar count left at the cleared figure after Undo brings the mail back.
  it("counts the mail again after an Undo", async () => {
    const state = setup();
    const nav = await sidebar();
    await waitFor(() => expect(cleanUp(nav).textContent).toBe("Clean up17"));
    state.mailboxes.a1 = { ...zero, notification: 10, newsletter: 5, promotion: 4 };
    state.emit({ type: "ActionUndone", actionId: "act1" });
    await waitFor(() => expect(cleanUp(nav).textContent).toBe("Clean up21"));
  });

  it("changes the count when switching account, without remounting the content (guards a reload on switch)", async () => {
    setup();
    const nav = await sidebar();
    const main = await screen.findByRole("main");
    await waitFor(() => expect(cleanUp(nav).textContent).toBe("Clean up17"));

    await userEvent.click(screen.getByRole("button", { name: /Account: All accounts/ }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "ann@work.example.test" }),
    );

    await waitFor(() => expect(cleanUp(nav).textContent).toBe("Clean up2"));
    expect(screen.getByRole("main")).toBe(main);
  });

  // Guards: an opened section that no sidebar entry marks as the current place.
  it("marks Clean up as the current place on the page and in an opened section", async () => {
    setup("/type/newsletter");
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const nav = await sidebar();
    await waitFor(() => expect(cleanUp(nav).getAttribute("aria-current")).toBe("page"));
    await userEvent.click(cleanUp(nav));
    await screen.findByRole("heading", { level: 1, name: "Clean up" });
    expect(cleanUp(nav).getAttribute("aria-current")).toBe("page");
  });

  it("lists the topics that hold email under their own heading and follows the account switch (guards an empty or stale topic list)", async () => {
    setup();
    const nav = await sidebar();
    await waitFor(() => expect(nav.getByRole("link", { name: /Job search/ })).toBeTruthy());
    expect(nav.getByText("Topics")).toBeTruthy();
    expect(nav.getByRole("link", { name: /Job search/ }).textContent).toContain("220");
    expect(nav.getByRole("link", { name: /Kindergarten/ })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: /Account: All accounts/ }));
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "ann@work.example.test" }),
    );
    await waitFor(() =>
      expect(nav.getByRole("link", { name: /Job search/ }).textContent).toContain("6"),
    );
    expect(nav.getByRole("link", { name: "Kindergarten, empty" })).toBeTruthy();
  });

  it("opens a topic with its name as the title (guards a topic link that lands on a nameless screen)", async () => {
    setup();
    const nav = await sidebar();
    await userEvent.click(await nav.findByRole("link", { name: /Kindergarten/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Kindergarten" })).toBeTruthy();
  });

  it("counts the accounts on the switcher and marks each account with its provider's logo, not All accounts (guards missing source marks)", async () => {
    setup();
    await sidebar();
    await userEvent.click(await screen.findByRole("button", { name: "Account: All accounts" }));

    const google = await screen.findByRole("menuitemradio", { name: "ann@example.test" });
    const microsoft = await screen.findByRole("menuitemradio", { name: "ann@work.example.test" });
    expect(
      google.querySelector('[data-slot="provider-icon"][data-provider="gmail"]'),
    ).not.toBeNull();
    expect(
      microsoft.querySelector('[data-slot="provider-icon"][data-provider="graph"]'),
    ).not.toBeNull();
    expect(
      screen.getByRole("menuitemradio", { name: "All accounts" }).querySelector("[data-provider]"),
    ).toBeNull();
  });

  it("keeps a signed-out account's logo and puts the warning beside its state (guards a warning that hides the provider)", async () => {
    setup("/overview", "system", [
      { accountId: "a2", provider: "Outlook", reason: "auth-expired" },
    ]);
    await sidebar();
    await userEvent.click(await screen.findByRole("button", { name: "Account: All accounts" }));

    const lost = await screen.findByRole("menuitemradio", { name: "ann@work.example.test" });
    await waitFor(() => expect(lost.querySelector('[data-icon="warn"]')).not.toBeNull());
    expect(lost.querySelector('[data-slot="provider-icon"][data-provider="graph"]')).not.toBeNull();
    const state = document.getElementById(lost.getAttribute("aria-describedby") ?? "");
    expect(state?.querySelector('[data-icon="warn"]')).not.toBeNull();
    expect(state?.textContent).toContain("Signed out");
    expect(
      screen
        .getByRole("menuitemradio", { name: "ann@example.test" })
        .querySelector('[data-icon="warn"]'),
    ).toBeNull();
  });

  it("shows the selected account's provider logo in the trigger and the users icon for All accounts (guards a trigger that ignores the account)", async () => {
    setup();
    await sidebar();
    const trigger = () => screen.getByRole("button", { name: /^Account: / });
    expect(trigger().querySelector("[data-slot=provider-icon]")).toBeNull();

    await userEvent.click(trigger());
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "ann@work.example.test" }),
    );
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: "Account: ann@work.example.test" })
          .querySelector('[data-slot="provider-icon"][data-provider="graph"][aria-hidden="true"]'),
      ).not.toBeNull(),
    );

    await userEvent.click(trigger());
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "ann@example.test" }));
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: "Account: ann@example.test" })
          .querySelector('[data-slot="provider-icon"][data-provider="gmail"]'),
      ).not.toBeNull(),
    );

    await userEvent.click(trigger());
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "All accounts" }));
    await waitFor(() => expect(trigger().querySelector("[data-slot=provider-icon]")).toBeNull());
    expect(trigger().querySelector('[data-icon="people"]')).not.toBeNull();
  });

  it("marks only the current screen with aria-current (guards a wrong or missing active item)", async () => {
    setup("/documents");
    const nav = await sidebar();
    await waitFor(() =>
      expect(nav.getByRole("link", { name: "Documents" }).getAttribute("aria-current")).toBe(
        "page",
      ),
    );
    expect(nav.getByRole("link", { name: "Overview" }).getAttribute("aria-current")).toBeNull();
  });

  it("renders one navigation and one switcher so rail and tabs are the same markup (guards separate mobile markup)", async () => {
    setup();
    await sidebar();
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /Account:/ })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Teams/ })).toBeNull();
  });

  it("tabs through the switcher, then Overview and Clean up in order (guards a rail or tab bar that reorders focus)", async () => {
    setup();
    const nav = await sidebar();
    await waitFor(() => expect(cleanUp(nav)).toBeTruthy());
    const focused: string[] = [];
    for (let i = 0; i < 3; i++) {
      await userEvent.tab();
      focused.push(
        document.activeElement?.getAttribute("aria-label") ??
          document.activeElement?.textContent ??
          "",
      );
    }
    expect(focused[0]).toMatch(/^Account:/);
    expect(focused[1]).toBe("Overview");
    expect(focused[2]).toMatch(/^Clean up/);
  });

  it("keeps theme and language out of the sidebar, with the only controls on Settings (guards pickers in the frame)", async () => {
    setup("/settings");
    await sidebar();
    await screen.findByRole("heading", { level: 1, name: "Settings" });

    const frame = screen.getByRole("complementary");
    expect(within(frame).queryByRole("radiogroup", { name: "Theme" })).toBeNull();
    expect(within(frame).queryByRole("button", { name: /^Language/ })).toBeNull();
    expect(screen.getAllByRole("radiogroup", { name: "Theme" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /^Language/ })).toHaveLength(1);
  });

  // Guards: a crash or a worker that never connects leaving a window with no title bar to move it by.
  it("keeps the title bar on the error screen", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <App
        workerClient={Promise.reject(new Error("worker gone"))}
        setWindowTheme={setWindowTheme}
      />,
    );
    await screen.findByRole("button", { name: "Try again" });
    expect(document.querySelector('[data-slot="title-bar"]')).not.toBeNull();
    logged.mockRestore();
  });

  // Guards: the Windows and Linux window buttons staying in the OS theme when the app shows another one.
  it("tells main the theme on screen, so the window buttons match it", async () => {
    setup("/overview", "dark");
    await sidebar();
    await waitFor(() => expect(setWindowTheme).toHaveBeenLastCalledWith("dark"));
  });
});

describe("screen transition", () => {
  const screenLayer = () => document.querySelector('[data-slot="sidebar-inset"]')?.lastElementChild;

  // Guards: a route change that swaps screens without replaying the transition.
  it("replays on a route change while the sidebar and its Pochi stay", async () => {
    setup();
    const nav = await sidebar();
    const mascot = await brandMascot();
    const before = screenLayer();
    expect(before?.className).toContain("animate-screen-in");

    await userEvent.click(nav.getByRole("link", { name: /^Documents/ }));
    await waitFor(() => expect(screenLayer()).not.toBe(before));
    expect(screenLayer()?.className).toContain("animate-screen-in");
    expect(await brandMascot()).toBe(mascot);
  });
});
