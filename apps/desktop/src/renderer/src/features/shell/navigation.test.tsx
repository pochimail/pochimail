// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";

afterEach(cleanup);

const setup = async (initialEntries = ["/overview"]) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "accounts.list": () => [],
      "scan.status": () => [],
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries },
  );
  render(<App workerClient={client} router={router} />);
  const nav = within(await screen.findByRole("navigation"));
  const open = async (name: RegExp, path: string) => {
    await userEvent.click(nav.getByRole("link", { name }));
    await waitFor(() => expect(router.state.resolvedLocation?.pathname).toBe(path));
  };
  return { router, open };
};

const scrollBox = (): HTMLElement => {
  const box = document.querySelector<HTMLElement>('[data-slot="sidebar-inset"]');
  if (box === null) throw new Error("no scroll box");
  return box;
};

const scrolledTo = (top: number): HTMLElement => {
  const box = scrollBox();
  Object.defineProperty(box, "scrollTop", { configurable: true, writable: true, value: top });
  return box;
};

const at = (router: Awaited<ReturnType<typeof setup>>["router"], path: string) =>
  waitFor(() => expect(router.state.resolvedLocation?.pathname).toBe(path));

describe("scroll position", () => {
  // Guards: a screen opening half scrolled because the previous one was.
  it("opens the next screen at the top, and the previous one too on the way back", async () => {
    const { router, open } = await setup();
    const box = scrolledTo(268);
    await open(/^Documents/, "/documents");
    await waitFor(() => expect(box.scrollTop).toBe(0));

    box.scrollTop = 90;
    router.history.back();
    await at(router, "/overview");
    await waitFor(() => expect(box.scrollTop).toBe(0));
  });

  // Guards: a filter change on the same screen throwing the person back to the top.
  it("keeps the position when only the filter changes", async () => {
    const { router } = await setup(["/documents"]);
    const box = scrolledTo(268);
    await router.navigate({ to: "/documents", search: { kind: "ticket" } });
    await waitFor(() => expect(router.state.resolvedLocation?.search.kind).toBe("ticket"));
    expect(box.scrollTop).toBe(268);
  });
});

describe("going back", () => {
  const shortcuts = [
    { name: "Cmd+[", key: "[", metaKey: true },
    { name: "Ctrl+[", key: "[", ctrlKey: true },
    { name: "Alt+Left", key: "ArrowLeft", altKey: true },
  ];

  // Guards: a person with no way back to the screen they came from.
  it.each(shortcuts)("returns to the previous screen on $name", async ({ name: _, ...press }) => {
    const { router, open } = await setup();
    await open(/^Activity/, "/activity");
    fireEvent.keyDown(document.body, press);
    await at(router, "/overview");
  });

  // Guards: back leaving the screen under an open dialog, or while a person types.
  it.each(["dialog", "alertdialog", "textbox"])("does nothing from a %s", async (role) => {
    const { router, open } = await setup();
    await open(/^Activity/, "/activity");
    const element = document.createElement(role === "textbox" ? "input" : "div");
    if (role !== "textbox") element.setAttribute("role", role);
    document.body.append(element);
    fireEvent.keyDown(role === "textbox" ? element : document.body, shortcuts[0] as object);
    expect(router.history.location.pathname).toBe("/activity");
    element.remove();
  });

  // Guards: an AltGr keyboard typing "[" being read as Ctrl+[.
  it("does nothing for a bracket typed with AltGr", async () => {
    const { router, open } = await setup();
    await open(/^Activity/, "/activity");
    fireEvent.keyDown(document.body, { key: "[", ctrlKey: true, modifierAltGraph: true });
    expect(router.history.location.pathname).toBe("/activity");
  });

  // Guards: the app's start redirect being a screen to go back to.
  it("has nowhere to go from the first screen", async () => {
    const { router } = await setup(["/"]);
    await at(router, "/overview");
    expect(router.history.canGoBack()).toBe(false);
  });
});
