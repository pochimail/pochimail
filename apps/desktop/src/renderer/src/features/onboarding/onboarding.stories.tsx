import { callIsolated } from "@pochimail/kernel/common";
import type { ReactElement } from "react";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

type Fake = {
  readonly connect?: () => Promise<OutputOf<"accounts.connect">>;
  readonly address?: string;
  readonly settingsFail?: boolean;
  readonly settingsPending?: boolean;
  readonly locale?: "en" | "fr" | "ja";
  readonly models?: OutputOf<"models.status">;
};

const never = () => new Promise<never>(() => undefined);

const IDLE_MODELS: OutputOf<"models.status"> = {
  state: "idle",
  tier: null,
  failure: null,
  receivedBytes: 0,
  totalBytes: 0,
  etaSeconds: null,
  models: [],
};

const fakeWorker = (fake: Fake = {}) => {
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
      "accounts.list": () =>
        fake.address === undefined
          ? []
          : [{ id: "acc-1", provider: "google" as const, displayName: fake.address }],
      "accounts.connect": () => (fake.connect ?? never)(),
      "accounts.cancelConnect": () => undefined,
      "models.status": () => fake.models ?? IDLE_MODELS,
      "settings.get": () => {
        if (fake.settingsPending === true) return never();
        if (fake.settingsFail === true) throw new Error("settings");
        return {
          autonomy: "suggest" as const,
          capabilities: {
            "catch-what-matters": true,
            declutter: true,
            organize: true,
            "save-documents": true,
          },
          notifications: true,
          locale: fake.locale ?? "en",
        };
      },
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

const Onboarding = ({ path, fake }: { path: string; fake?: Fake }) => {
  const client = fakeWorker(fake);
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
    callIsolated(() => walk(sheet.cssRules));
  }
  return selectors[0] ?? null;
};

export default { title: "Screens/Onboarding", parameters: { layout: "fullscreen" } };

// Guards: a visible focus ring on the first step's title after the route change moves focus to it.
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

const width = (px: number) => (Story: () => ReactElement) => (
  <div style={{ width: px, maxWidth: "100%", height: "100vh" }}>
    <Story />
  </div>
);

const clickGmail = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const button = await waitFor(
    () =>
      Array.from(canvasElement.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("Gmail"),
      ) ?? null,
  );
  button.click();
};

export const Waiting = {
  render: () => <Onboarding path="/connect" />,
  play: clickGmail,
};
export const Cancelled = {
  render: () => (
    <Onboarding path="/connect" fake={{ connect: async () => ({ status: "cancelled" }) }} />
  ),
  play: clickGmail,
};
export const Failed = {
  render: () => (
    <Onboarding
      path="/connect"
      fake={{ connect: async () => ({ status: "failed", reason: "provider-failed" }) }}
    />
  ),
  play: clickGmail,
};
export const FailedDark = { ...Failed, decorators: [darkFullscreen] };
export const ConnectNarrow = { ...Connect, decorators: [width(720)] };
export const ConnectPhone = { ...Connect, decorators: [width(390)] };
export const SetupConnected = {
  render: () => <Onboarding path="/setup" fake={{ address: "me@example.com" }} />,
};
export const SetupConnectedDark = { ...SetupConnected, decorators: [darkFullscreen] };
export const SetupLongAddress = {
  render: () => (
    <Onboarding
      path="/setup"
      fake={{ address: "accounts-payable-department-and-receipts@long-company-name.example" }}
    />
  ),
  decorators: [width(720)],
};
export const SetupModels = {
  render: () => (
    <Onboarding
      path="/setup"
      fake={{
        address: "me@example.com",
        models: {
          state: "downloading",
          tier: "T1",
          failure: null,
          receivedBytes: 300 * 1024 ** 2,
          totalBytes: 1500 * 1024 ** 2,
          etaSeconds: 240,
          models: [],
        },
      }}
    />
  ),
};
export const SetupSettingsError = {
  render: () => (
    <Onboarding path="/setup" fake={{ address: "me@example.com", settingsFail: true }} />
  ),
};
export const SetupLoading = {
  render: () => (
    <Onboarding path="/setup" fake={{ address: "me@example.com", settingsPending: true }} />
  ),
};
export const SetupPhone = { ...SetupConnected, decorators: [width(390)] };
export const ConnectFrench = {
  render: () => <Onboarding path="/connect" fake={{ locale: "fr" }} />,
  decorators: [width(720)],
};
export const SetupJapanese = {
  render: () => <Onboarding path="/setup" fake={{ address: "me@example.com", locale: "ja" }} />,
  decorators: [width(720)],
};
