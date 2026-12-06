// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { App } from "./app/app.tsx";

afterEach(cleanup);

const createFakeAppClient = (hasConnectedAccount: boolean) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount, needsReauth: [] }),
      "device.name": () => "Mac" as const,
      "accounts.list": () => [],
      "overview.get": () => ({
        scanned: 0,
        toReview: 0,
        waiting: 0,
        deadlines: 0,
        important: 0,
        oldestWaitingDays: 0,
        cleanable: [],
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
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "scan.status": () => [],
      "settings.get": () => ({
        autonomy: "suggest" as const,
        capabilities: {
          "catch-what-matters": true,
          declutter: true,
          organize: true,
          "save-documents": true,
        },
        notifications: true,
      }),
    },
    subscriptions: {
      "app.events": () => undefined,
      "scan.progress": () => undefined,
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  return {
    client,
    close: () => {
      port1.close();
      port2.close();
    },
  };
};

describe("first-run redirect from app.state", () => {
  it("lands on the first step on first launch when no account is connected", async () => {
    const fake = createFakeAppClient(false);
    render(<App workerClient={fake.client} />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Hi, I’m Pochi." })).toBeTruthy(),
    );
    expect(screen.queryByRole("heading", { name: "Overview" })).toBeNull();
    fake.close();
  });

  it("lands on Overview when a connected account already exists", async () => {
    const fake = createFakeAppClient(true);
    render(<App workerClient={fake.client} />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy());
    expect(screen.queryByRole("heading", { name: "Hi, I’m Pochi." })).toBeNull();
    fake.close();
  });

  // Guards: a first step that does not say where the person is in the first run.
  it("the first step reads Step 1 of 3", async () => {
    const fake = createFakeAppClient(false);
    render(<App workerClient={fake.client} />);
    expect(await screen.findByText("Step 1 of 3")).toBeTruthy();
    fake.close();
  });

  // Guards: focus dropping to <body> after the redirect (keyboard users lose their place).
  it("moves focus to the first step's heading", async () => {
    const fake = createFakeAppClient(false);
    render(<App workerClient={fake.client} />);
    const heading = await screen.findByRole("heading", { name: "Hi, I’m Pochi." });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    fake.close();
  });

  // Guards: the dark/light switch and the language switch vanishing from the first step.
  it("keeps one compact theme and language control on the first step", async () => {
    const fake = createFakeAppClient(false);
    render(<App workerClient={fake.client} />);
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeTruthy());
    expect(screen.getAllByRole("radiogroup", { name: "Theme" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^Language/ })).toBeTruthy();
    fake.close();
  });

  // Guards: the controls drifting off the window's right edge.
  it("pins the onboarding appearance controls top-right", async () => {
    const fake = createFakeAppClient(false);
    try {
      render(<App workerClient={fake.client} />);
      await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeTruthy());

      const wrapper = document.querySelector('[data-slot="appearance-controls"]')?.parentElement;
      const header = wrapper?.parentElement;
      expect(wrapper?.classList.contains("absolute")).toBe(true);
      expect(wrapper?.classList.contains("top-1/2")).toBe(true);
      expect(wrapper?.classList.contains("-translate-y-1/2")).toBe(true);
      expect(wrapper?.classList.contains("right-4")).toBe(true);
      expect(wrapper?.classList.contains("@phone:right-8")).toBe(false);
      expect(header?.tagName).toBe("HEADER");
      expect(header?.nextElementSibling?.tagName).toBe("MAIN");
      expect(header?.nextElementSibling?.className).toMatch(/\bpx-4\b.*@phone:px-8/);
    } finally {
      fake.close();
    }
  });

  // Guards: the header becoming a drag region where the OS has its own title bar.
  it("leaves the onboarding header undraggable outside macOS", async () => {
    const fake = createFakeAppClient(false);
    render(<App workerClient={fake.client} />);
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeTruthy());
    const header = document.querySelector("header");
    expect(header?.className).not.toContain("app-region:drag");
    fake.close();
  });
});
