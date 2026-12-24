// @vitest-environment jsdom
// Guards: a Connect screen that keeps Microsoft, traps the person in an error or waiting state, skips Setup on a first
// account, shows Setup again when adding one, drops the three promises, or assumes a Mac.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const harness = (
  outcomes: OutputOf<"accounts.connect">[],
  existing = 0,
  hang = false,
  listFails: boolean | "after-first" = false,
  throwFirst = false,
  initialEntries = ["/connect"],
) => {
  let release: (() => void) | undefined;
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  let connects = 0;
  let lists = 0;
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({
        status: "ready" as const,
        hasConnectedAccount: existing > 0,
        needsReauth: [],
      }),
      "accounts.list": () => {
        lists += 1;
        if (listFails === true || (listFails === "after-first" && lists > 1))
          throw new Error("list failed");
        return Array.from({ length: existing }, (_, n) => ({
          id: `acc-${n}`,
          provider: "google" as const,
          displayName: "a@example.test",
        }));
      },
      "accounts.cancelConnect": () => {
        release?.();
      },
      "accounts.connect": async () => {
        connects += 1;
        if (throwFirst && connects === 1) throw new Error("ipc failed");
        if (hang && connects === 1) await new Promise<void>((resolve) => (release = resolve));
        return outcomes.shift() ?? { status: "failed" as const, reason: "unknown" as const };
      },
      "settings.get": () => ({
        rules: [],
        capabilities: {
          "catch-what-matters": true,
          declutter: true,
          organize: true,
          "save-documents": true,
        },
        notifications: true,
      }),
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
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
      "overview.mailbox": () => ({
        months: [],
        types: [],
        accounts: [{ accountId: "acc-0", emails: 48210, size: 0 }],
      }),
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries },
  );
  render(<App workerClient={client} router={router} />);
  return { router, connects: () => connects };
};

const gmail = () => screen.getByRole("button", { name: /Continue with Gmail/ });

describe("Connect screen", () => {
  it("offers a real Gmail button only, with Pochi, the welcome and the three promises", async () => {
    harness([]);
    const provider = await screen.findByRole("button", { name: /Continue with Gmail/ });
    expect(screen.queryByRole("button", { name: /Continue with Google/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Microsoft/ })).toBeNull();
    expect(screen.queryByText(/IMAP/)).toBeNull();
    expect(screen.queryByText(/version 1\.1/)).toBeNull();
    expect(provider.querySelectorAll("svg")).toHaveLength(1);
    const well = provider.querySelector("span[aria-hidden='true']");
    expect(well?.className).toContain("size-6.5");
    const logo = well?.querySelector("img");
    expect(logo?.getAttribute("width")).toBe("20");
    expect(decodeURIComponent(logo?.getAttribute("src") ?? "")).toContain("<title>Gmail</title>");
    expect(provider.className).toContain("hover:bg-muted");
    expect(provider.className).toContain("rounded-xl");
    expect(screen.getByRole("heading", { level: 1, name: "Hi, I’m Pochi." })).toBeTruthy();
    expect(document.querySelector('[data-slot="pochi"]')).toBeTruthy();
    expect(await screen.findByText("Your email is only processed on this computer.")).toBeTruthy();
    const promises = screen.getByRole("list", { name: "My promises" });
    expect(promises.querySelectorAll("li")).toHaveLength(3);
    expect(promises.textContent).toContain("I start read-only.");
    expect(promises.textContent).toContain("I never see your password.");
  });

  // Guards: a blank stage while the browser sign-in runs, or a mailbox that keeps swaying with reduced motion.
  it.each([
    [false, true],
    [true, false],
  ])(
    "fills the waiting stage with a mailbox; reduced motion %s sways %s",
    async (reduced, sways) => {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: reduced && query.includes("reduce"),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      harness([], 0, true);
      fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
      await screen.findByRole("button", { name: "Cancel" });
      const objects = [...document.querySelectorAll('[data-slot="object-icon"]')];
      const mailbox = objects.filter((icon) => icon.classList.contains("w-20"));
      expect(mailbox).toHaveLength(1);
      expect(mailbox[0]?.classList.contains("animate-presence-sway")).toBe(sways);
    },
  );

  // Guards: wording that names a platform, such as Mac, instead of the computer.
  it("says this computer, never a platform name", async () => {
    harness([]);
    expect(await screen.findByText(/right here on this computer/)).toBeTruthy();
    expect(screen.queryByText(/\bMac\b|\bPC\b/)).toBeNull();
  });

  it("a first account goes to Setup and leaves nothing to go back to", async () => {
    const h = harness([{ status: "connected", accountId: "acc-1" }]);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    // Guards: going back from a later screen into the sign-in that is done.
    expect(h.router.history.canGoBack()).toBe(false);
    // Guards: a Setup form that throws "ResizeObserver is not defined" in jsdom, but only when it mounts before the test ends.
    expect((await screen.findAllByRole("checkbox")).length).toBeGreaterThan(0);
  });

  it("adding an account to an existing setup skips Setup", async () => {
    const h = harness([{ status: "connected", accountId: "acc-9" }], 1);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/overview"));
  });

  it("shows the happy pose on a successful connect before moving on (guards a success with no Pochi reaction)", async () => {
    const h = harness([{ status: "connected", accountId: "acc-1" }]);
    const navigate = h.router.navigate;
    let releaseNavigate = () => {};
    h.router.navigate = ((options: Parameters<typeof navigate>[0]) => {
      releaseNavigate = () => void navigate(options);
      return Promise.resolve();
    }) as typeof navigate;

    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    await waitFor(() =>
      expect(document.querySelector('[data-slot="pochi"]')?.getAttribute("data-pose")).toBe(
        "happy",
      ),
    );
    expect(h.router.state.location.pathname).toBe("/connect");
    releaseNavigate();
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  it("a cancelled sign-in offers retry and Back instead of a dead end", async () => {
    const h = harness([{ status: "cancelled" }, { status: "connected", accountId: "acc-1" }]);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    expect(await screen.findByText(/Sign-in was cancelled/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("button", { name: /Continue with Gmail/ })).toBeTruthy();
    expect(screen.queryByText(/Sign-in was cancelled/)).toBeNull();
    fireEvent.click(gmail());
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    expect(h.connects()).toBe(2);
  });

  it("a failure offers retry and Back; Back restores the sign-in button", async () => {
    const h = harness([
      { status: "failed", reason: "unknown" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("I couldn’t connect");
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("button", { name: /Continue with Gmail/ })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(gmail());
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    expect(h.connects()).toBe(2);
  });

  it("an IPC error stays recoverable through Try again", async () => {
    const h = harness([{ status: "connected", accountId: "acc-1" }], 0, false, false, true);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("I couldn’t connect");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    expect(h.connects()).toBe(2);
  });

  it("a missing sign-in setup explains itself and stays recoverable", async () => {
    const h = harness([
      { status: "failed", reason: "not-configured" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("no Google sign-in");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  it("a missing email address explains itself and stays recoverable", async () => {
    const h = harness([
      { status: "failed", reason: "no-address" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("email address");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  it("a provider failure names the next step and stays recoverable", async () => {
    const h = harness([
      { status: "failed", reason: "provider-failed" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("Check your connection");
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  it("unavailable local storage names a restart and stays recoverable", async () => {
    const h = harness([
      { status: "failed", reason: "storage-unavailable" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("Restart Pochimail");
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  // Guards: the first page ignoring an address that is already connected and leaving the person on sign-in.
  it("an address already connected opens Overview instead of Setup", async () => {
    const h = harness([{ status: "already-connected", accountId: "acc-1" }], 0, false, true);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/overview"));
  });

  it("a failing account list does not hide a connect: it goes to Setup as a first account", async () => {
    const h = harness([{ status: "connected", accountId: "acc-1" }], 0, false, true);
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("Cancel while waiting shows a clear waiting state, stops the sign-in and stays recoverable", async () => {
    const h = harness(
      [{ status: "cancelled" }, { status: "connected", accountId: "acc-1" }],
      0,
      true,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Continue with Gmail/ }));
    expect(await screen.findByText(/Waiting for you to sign in/)).toBeTruthy();
    const cancelButton = screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement;
    fireEvent.click(cancelButton);
    await waitFor(() => expect(cancelButton.disabled || !cancelButton.isConnected).toBe(true));
    expect(await screen.findByText(/Sign-in was cancelled/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  // Guards: an old Add account link landing on the first-run page while accounts exist.
  it("an old Add account link opens Settings with the Add an account dialog", async () => {
    const h = harness([], 1, false, false, false, ["/connect?add=true"]);
    expect(await screen.findByRole("dialog", { name: "Add an account" })).toBeTruthy();
    expect(h.router.state.location.pathname).toBe("/settings");
  });

  // Guards: an old Add account link with no account left showing nothing to sign in with.
  it("an old Add account link with no account opens the first page", async () => {
    const h = harness([], 0, false, false, false, ["/connect?add=true"]);
    expect(await screen.findByRole("heading", { level: 1, name: "Hi, I’m Pochi." })).toBeTruthy();
    expect(h.router.state.location.search).toEqual({});
  });

  // Guards: the switcher hiding each account's state, or Add and Manage doing nothing.
  it("the switcher says each account's state and opens Add an account and Settings", async () => {
    const h = harness([], 1, false, false, false, ["/overview"]);
    await userEvent.click(await screen.findByRole("button", { name: /Account:/ }));
    const row = await screen.findByRole("menuitemradio", { name: "a@example.test" });
    await waitFor(() =>
      expect(row.getAttribute("aria-describedby") && row.textContent).toContain(
        "Ready · 48,210 emails",
      ),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Manage accounts" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/settings"));
    await userEvent.click(await screen.findByRole("button", { name: /Account:/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Add an account…" }));
    expect(await screen.findByRole("dialog", { name: "Add an account" })).toBeTruthy();
  });

  // Guards: an address already connected added again silently, or no way to reach it.
  it("the dialog says an address is already connected and opens it", async () => {
    const h = harness(
      [{ status: "already-connected", accountId: "acc-0" }],
      1,
      false,
      false,
      false,
      ["/settings?add=true"],
    );
    const dialog = await screen.findByRole("dialog", { name: "Add an account" });
    await userEvent.click(within(dialog).getByRole("button", { name: /Continue with Gmail/ }));
    expect((await within(dialog).findByRole("alert")).textContent).toContain(
      "a@example.test is already connected",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Open it" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/overview"));
    expect(h.router.state.location.search).toEqual({ account: "acc-0" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // Guards: a failed accounts refresh emptying the dialog's list instead of keeping it next to Try again.
  it("a failed accounts refresh keeps the connected rows next to Try again", async () => {
    harness([{ status: "already-connected", accountId: "acc-0" }], 1, false, "after-first", false, [
      "/settings?add=true",
    ]);
    const dialog = await screen.findByRole("dialog", { name: "Add an account" });
    await within(dialog).findByText("a@example.test");
    await userEvent.click(within(dialog).getByRole("button", { name: /Continue with Gmail/ }));
    const retry = await within(dialog).findByRole(
      "button",
      { name: "Try again" },
      { timeout: 5000 },
    );
    expect(within(dialog).getAllByText("a@example.test").length).toBeGreaterThan(0);
    expect(retry.closest("li")?.getAttribute("role")).toBe("alert");
  });

  // Guards: a new account connected from the dialog leaving the dialog open or the new account unselected.
  it("the dialog closes on a new account and opens it", async () => {
    const h = harness([{ status: "connected", accountId: "acc-9" }], 1, false, false, false, [
      "/settings?add=true",
    ]);
    const dialog = await screen.findByRole("dialog", { name: "Add an account" });
    await userEvent.click(within(dialog).getByRole("button", { name: /Continue with Gmail/ }));
    await waitFor(() => expect(h.router.state.location.search).toEqual({ account: "acc-9" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // Guards: the first step offering an exit that leads nowhere.
  it("first-run Connect has no Back control", async () => {
    harness([]);
    await screen.findByRole("button", { name: /Continue with Gmail/ });
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });
});
