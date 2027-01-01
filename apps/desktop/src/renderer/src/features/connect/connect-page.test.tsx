// @vitest-environment jsdom
// Guards: a Connect screen that keeps Microsoft, traps the person in an error or waiting state, skips Setup on a first
// account, shows Setup again when adding one, loses the provider list, or assumes a Mac.

import { offered } from "@pochimail/providers/registry";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "#renderer/app/app.tsx";
import type { PasswordInput } from "#renderer/lib/use-connect-account.ts";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const harness = (
  outcomes: OutputOf<"accounts.connect">[],
  existing = 0,
  hang: boolean | "always" = false,
  listFails: boolean | "after-first" = false,
  throwFirst = false,
  initialEntries = ["/connect"],
  reconnect = false,
  outlook = false,
) => {
  let release: (() => void) | undefined;
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  let connects = 0;
  let lists = 0;
  const logins: PasswordInput[] = [];
  const chosen: string[] = [];
  const signInWithPassword = (input: PasswordInput) => {
    logins.push(input);
    if (input.address === "a@example.test")
      return { status: "already-connected" as const, accountId: "acc-0" };
    return logins.length === 1
      ? { status: "failed" as const, reason: "wrong-password" as const }
      : { status: "connected" as const, accountId: "acc-1" };
  };
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({
        status: "ready" as const,
        hasConnectedAccount: existing > 0,
        needsReauth: [],
        ...(reconnect ? { reconnect } : {}),
      }),
      "accounts.list": () => {
        lists += 1;
        if (listFails === true || (listFails === "after-first" && lists > 1))
          throw new Error("list failed");
        return Array.from({ length: existing }, (_, n) => ({
          id: `acc-${n}`,
          provider: "gmail" as const,
          displayName: "a@example.test",
        }));
      },
      "accounts.providers": () => ({ available: offered(() => outlook) }),
      "accounts.cancelConnect": () => {
        release?.();
      },
      "accounts.connect": async (input) => {
        if ("password" in input) return signInWithPassword(input);
        const { provider } = input;
        chosen.push(provider);
        connects += 1;
        if (throwFirst && connects === 1) throw new Error("ipc failed");
        if (hang && (hang === "always" || connects === 1))
          await new Promise<void>((resolve) => (release = resolve));
        return outcomes.shift() ?? { status: "failed" as const, reason: "unknown" as const };
      },
      "accounts.passwordPreset": ({ address }) => ({
        provider: address.endsWith("@icloud.com") ? ("icloud" as const) : null,
      }),
      "settings.get": () => ({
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
  return { router, connects: () => connects, chosen, logins };
};

const findGmail = () => screen.findByRole("button", { name: "Connect Gmail" });

const pick = async (provider: string) => {
  await userEvent.click(await screen.findByRole("button", { name: "Choose provider" }));
  await userEvent.click(
    await screen.findByRole("menuitem", { name: new RegExp(`${provider}$`, "u") }),
  );
};

describe("Connect screen", () => {
  it("offers Connect Gmail, with the promise and the four drawings", async () => {
    harness([]);
    await findGmail();
    expect(screen.getByRole("heading", { level: 1, name: "Connect your email" })).toBeTruthy();
    expect(
      screen.getByText("Your email stays on this computer. I change nothing until you say yes."),
    ).toBeTruthy();
    expect(screen.queryByText(/\bMac\b|\bPC\b/)).toBeNull();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(4);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText("Outlook")).toBeNull();
  });

  // Guards: a list that the keyboard cannot reach or leave, that offers a provider the build cannot sign in to, or loses its marks.
  it.each([
    ["with", true, ["Gmail", "Outlook", "Yahoo", "iCloud", "IMAP"]],
    ["without", false, ["Gmail", "Yahoo", "iCloud", "IMAP"]],
  ])(
    "%s a Microsoft client id, opens the list by keyboard, and Escape closes it",
    async (_, outlook, names) => {
      const h = harness([], 0, false, false, false, ["/connect"], false, outlook);
      const arrow = await screen.findByRole("button", { name: "Choose provider" });
      arrow.focus();
      await userEvent.keyboard("{Enter}");
      const items = await screen.findAllByRole("menuitem");
      expect(
        items.map((item) => [item.textContent, item.querySelector("img, svg") !== null]),
      ).toEqual(names.map((name) => [name, true]));
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
      expect(document.activeElement).toBe(arrow);
      expect(h.connects()).toBe(0);
    },
  );

  // Guards: a build set up for Outlook that drops the one button, signs in or retries with the wrong provider,
  // or blames Google for a Microsoft failure.
  it.each([
    ["Connect", "/connect", 0],
    ["Add account", "/settings?add=true", 1],
  ])("%s signs in to Outlook from the list and retries it", async (_, entry, existing) => {
    const failed = { status: "failed", reason: "provider-failed" } as const;
    const h = harness([failed], existing, false, false, false, [entry], false, true);
    await findGmail();
    await userEvent.click(screen.getByRole("button", { name: "Choose provider" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Outlook" }));
    expect((await screen.findByRole("alert")).textContent).toContain("signing in with Microsoft");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.chosen).toEqual(["graph", "graph"]));
    expect(await screen.findByRole("button", { name: "Choose provider" })).toBeTruthy();
  });

  // Guards: a named provider asking for its server, or signing in to another one.
  it("presets the server of a provider picked by name and says where its password is", async () => {
    const h = harness([]);
    await pick("iCloud");
    const dialog = await screen.findByRole("dialog", { name: "Connect iCloud Mail" });
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(2);
    expect(within(dialog).queryByLabelText("IMAP server")).toBeNull();
    await userEvent.type(within(dialog).getByLabelText("Email address"), "me@example.com");
    await userEvent.type(within(dialog).getByLabelText("App-specific password"), "app-password");
    await userEvent.click(within(dialog).getByRole("button", { name: "Connect" }));
    await waitFor(() => expect(h.logins).toHaveLength(1));
    expect(h.logins[0]?.provider).toBe("icloud");
    expect(h.logins[0]?.server).toBeUndefined();
  });

  // Guards: a refused Yahoo or iCloud password leaving people to retype their usual one.
  it.each([
    ["Yahoo", "App password", "Use an app password"],
    ["iCloud", "App-specific password", "Use an app-specific password"],
  ])("points a refused %s password to the right one", async (name, label, says) => {
    harness([]);
    await pick(name);
    await userEvent.type(screen.getByLabelText("Email address"), "me@example.com");
    await userEvent.type(screen.getByLabelText(label), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect((await screen.findByRole("alert")).textContent).toContain(says);
  });

  // Guards: an app password kept on screen after it is refused, or a form emptied by one mistake.
  it("asks any other provider for its server and keeps the form", async () => {
    const h = harness([]);
    await pick("IMAP");
    const address = screen.getByLabelText<HTMLInputElement>("Email address");
    const password = screen.getByLabelText<HTMLInputElement>("Password");
    const server = screen.getByLabelText<HTMLInputElement>("IMAP server");
    await userEvent.type(address, "me@example.com");
    await userEvent.type(server, "imap.example.com");
    await userEvent.type(password, "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect((await screen.findByRole("alert")).textContent).toContain("didn’t accept");
    expect([address.value, server.value, password.value]).toEqual([
      "me@example.com",
      "imap.example.com",
      "",
    ]);
    await userEvent.type(password, "right");
    await userEvent.click(screen.getByRole("button", { name: "Connect" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    expect(h.logins[1]?.server).toEqual({ host: "imap.example.com", port: 993 });
  });

  it("a first account goes to Setup and leaves nothing to go back to", async () => {
    const h = harness([{ status: "connected", accountId: "acc-1" }]);
    fireEvent.click(await findGmail());
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    // Guards: going back from a later screen into the sign-in that is done.
    expect(h.router.history.canGoBack()).toBe(false);
    expect(await screen.findByRole("button", { name: "Read my mailbox" })).toBeTruthy();
  });

  it("adding an account to an existing setup skips Setup", async () => {
    const h = harness([{ status: "connected", accountId: "acc-9" }], 1);
    fireEvent.click(await findGmail());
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

    fireEvent.click(await findGmail());
    await waitFor(() =>
      expect(document.querySelector('[data-slot="pochi"]')?.getAttribute("data-pose")).toBe(
        "happy",
      ),
    );
    expect(h.router.state.location.pathname).toBe("/connect");
    releaseNavigate();
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  it("a cancelled sign-in offers Try again instead of a dead end", async () => {
    const h = harness([{ status: "cancelled" }, { status: "connected", accountId: "acc-1" }]);
    fireEvent.click(await findGmail());
    expect(await screen.findByText(/Sign-in was cancelled/)).toBeTruthy();
    expect(screen.getByText("Nothing was connected.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    expect(h.connects()).toBe(2);
  });

  it("a failure says nothing was changed and offers Try again", async () => {
    const h = harness([
      { status: "failed", reason: "unknown" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await findGmail());
    expect((await screen.findByRole("alert")).textContent).toBe("Nothing was changed.");
    expect(screen.getByRole("heading", { level: 1, name: "Couldn’t connect" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    expect(h.connects()).toBe(2);
  });

  it("an IPC error stays recoverable through Try again", async () => {
    const h = harness([{ status: "connected", accountId: "acc-1" }], 0, false, false, true);
    fireEvent.click(await findGmail());
    expect((await screen.findByRole("alert")).textContent).toBe("Nothing was changed.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    expect(h.connects()).toBe(2);
  });

  it("a missing sign-in setup explains itself and stays recoverable", async () => {
    const h = harness([
      { status: "failed", reason: "not-configured" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await findGmail());
    expect((await screen.findByRole("alert")).textContent).toContain("no Google sign-in");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  it("a missing email address explains itself and stays recoverable", async () => {
    const h = harness([
      { status: "failed", reason: "no-address" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await findGmail());
    expect((await screen.findByRole("alert")).textContent).toContain("email address");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  it("a provider failure names the next step and stays recoverable", async () => {
    const h = harness([
      { status: "failed", reason: "provider-failed" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await findGmail());
    expect((await screen.findByRole("alert")).textContent).toContain("Check your connection");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  it("unavailable local storage names a restart and stays recoverable", async () => {
    const h = harness([
      { status: "failed", reason: "storage-unavailable" },
      { status: "connected", accountId: "acc-1" },
    ]);
    fireEvent.click(await findGmail());
    expect((await screen.findByRole("alert")).textContent).toContain("Restart Pochimail");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
  });

  // Guards: the first page ignoring an address that is already connected and leaving the person on sign-in.
  it("an address already connected opens Overview instead of Setup", async () => {
    const h = harness([{ status: "already-connected", accountId: "acc-1" }], 0, false, true);
    fireEvent.click(await findGmail());
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/overview"));
  });

  it("a failing account list does not hide a connect: it goes to Setup as a first account", async () => {
    const h = harness([{ status: "connected", accountId: "acc-1" }], 0, false, true);
    fireEvent.click(await findGmail());
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/setup"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("Cancel while waiting stops the sign-in and stays recoverable", async () => {
    const h = harness(
      [{ status: "cancelled" }, { status: "connected", accountId: "acc-1" }],
      0,
      true,
    );
    fireEvent.click(await findGmail());
    expect(await screen.findByText("Sign in on Google’s page.")).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(4);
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
    expect(
      await screen.findByRole("heading", { level: 1, name: "Connect your email" }),
    ).toBeTruthy();
    expect(h.router.state.location.search).toEqual({});
  });

  // Guards: the switcher hiding each account's state, or Add and Manage doing nothing.
  it("the switcher says each account's state and opens Add an account and Settings", async () => {
    const h = harness([], 1, false, false, false, ["/overview"]);
    await userEvent.click(await screen.findByRole("button", { name: /Account:/ }));
    const row = await screen.findByRole("menuitemradio", { name: "a@example.test" });
    await waitFor(() =>
      expect(row.getAttribute("aria-describedby") && row.textContent).toContain("48,210 emails"),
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
    await userEvent.click(within(dialog).getByRole("button", { name: "Connect Gmail" }));
    expect((await within(dialog).findByRole("alert")).textContent).toContain(
      "a@example.test is already connected",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Open it" }));
    await waitFor(() => expect(h.router.state.location.pathname).toBe("/overview"));
    expect(h.router.state.location.search).toEqual({ account: "acc-0" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // Guards: an IMAP address added again closing the dialog as if it were a new account.
  it("the dialog says an IMAP address is already connected", async () => {
    harness([], 1, false, false, false, ["/settings?add=true"]);
    const dialog = await screen.findByRole("dialog", { name: "Add an account" });
    await pick("IMAP");
    await userEvent.type(screen.getByLabelText("Email address"), "a@example.test");
    await userEvent.type(screen.getByLabelText("IMAP server"), "imap.example.com");
    await userEvent.type(screen.getByLabelText("Password"), "made-up");
    await userEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect((await within(dialog).findByRole("alert")).textContent).toContain(
      "a@example.test is already connected",
    );
  });

  // Guards: a failed accounts refresh emptying the dialog's list instead of keeping it next to Try again.
  it("a failed accounts refresh keeps the connected rows next to Try again", async () => {
    harness([{ status: "already-connected", accountId: "acc-0" }], 1, false, "after-first", false, [
      "/settings?add=true",
    ]);
    const dialog = await screen.findByRole("dialog", { name: "Add an account" });
    await within(dialog).findByText("a@example.test");
    await userEvent.click(within(dialog).getByRole("button", { name: "Connect Gmail" }));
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
    await userEvent.click(within(dialog).getByRole("button", { name: "Connect Gmail" }));
    await waitFor(() => expect(h.router.state.location.search).toEqual({ account: "acc-9" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // Guards: a second sign-in that can no longer be cancelled after the first was.
  it("cancels a second sign-in too", async () => {
    harness([], 0, "always");
    fireEvent.click(await findGmail());
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    const again = (await screen.findByRole("button", { name: "Cancel" })) as HTMLButtonElement;
    expect(again.disabled).toBe(false);
  });

  // Guards: a person whose old data was set aside seeing a first run with no word of why.
  it("asks to reconnect in place of the usual description", async () => {
    harness([], 0, false, false, false, ["/connect"], true);
    expect(
      await screen.findByText("Welcome back. Please connect your account again."),
    ).toBeTruthy();
    expect(screen.queryByText(/I change nothing until you say yes/)).toBeNull();
  });
});
