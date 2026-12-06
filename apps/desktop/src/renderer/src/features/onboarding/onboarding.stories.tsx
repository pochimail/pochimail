import type { ReactElement } from "react";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

// Renders the real onboarding layout and pages against a fake worker.
const fakeWorker = () => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({
        status: "ready" as const,
        hasConnectedAccount: false,
        needsReauth: [],
      }),
      "device.name": () => "Mac" as const,
      "accounts.list": () => [],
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
      "settings.update": () => undefined,
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  return createRpcClient(fromDomPort(port1));
};

const waitFor = async <T,>(read: () => T | null): Promise<T> => {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const value = read();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Connect did not render");
};

const Onboarding = ({ path }: { path: string }) => {
  const client = fakeWorker();
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  return <App workerClient={client} router={router} />;
};

const darkFullscreen = (Story: () => ReactElement) => (
  <div className="dark min-h-screen w-full bg-background text-foreground">
    <Story />
  </div>
);

/**
 * Chrome only matches :focus-visible after a trusted key event, which a Storybook play function cannot
 * synthesize. Checking the stylesheet as well lets a restored focus-visible ring rule fail the guard.
 */
const focusVisibleH1Rule = () => {
  const selectors: string[] = [];
  const walk = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSGroupingRule) walk(rule.cssRules);
      if (
        rule instanceof CSSStyleRule &&
        rule.selectorText.includes(":focus-visible") &&
        /\bh1\b/.test(rule.selectorText)
      ) {
        selectors.push(rule.selectorText);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walk(sheet.cssRules);
    } catch {
      // Cross-origin sheets cannot affect the app's h1 and are irrelevant to this guard.
    }
  }
  return selectors[0] ?? null;
};

export default { title: "Screens/Onboarding", parameters: { layout: "fullscreen" } };

// Guards the first step's title against a visible focus ring after the route change moves focus to it.
export const Connect = {
  render: () => <Onboarding path="/connect" />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const heading = await waitFor(() => canvasElement.querySelector("h1"));
    const addedTabindex = !heading.hasAttribute("tabindex");
    if (addedTabindex) heading.setAttribute("tabindex", "-1");
    heading.focus();
    try {
      if (document.activeElement !== heading) {
        throw new Error("Connect title ring: h1 did not take focus");
      }
      const boxShadow = getComputedStyle(heading).boxShadow;
      if (boxShadow !== "none") throw new Error(`Connect title ring while focused: ${boxShadow}`);
      const focusRule = focusVisibleH1Rule();
      if (focusRule) throw new Error(`Connect title focus-visible rule: ${focusRule}`);
    } finally {
      heading.blur();
      if (addedTabindex) heading.removeAttribute("tabindex");
    }
  },
};

export const ConnectDark = {
  ...Connect,
  decorators: [darkFullscreen],
};

export const AddAccount = { render: () => <Onboarding path="/connect?add=true" /> };
export const Setup = { render: () => <Onboarding path="/setup" /> };
export const Settings = { render: () => <Onboarding path="/settings" /> };
