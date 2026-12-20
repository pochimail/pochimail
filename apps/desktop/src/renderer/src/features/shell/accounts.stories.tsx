import type { ReactElement } from "react";
import { App } from "#renderer/app/app.tsx";
import { createAppRouter } from "#renderer/router.tsx";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";

type Account = OutputOf<"accounts.list">[number];

const TWO: Account[] = [
  { id: "acc-1", provider: "google", displayName: "me@example.com" },
  { id: "acc-2", provider: "google", displayName: "me@work.example" },
];

const SIX: Account[] = [
  ...TWO,
  { id: "acc-3", provider: "google", displayName: "family.receipts.and.subscriptions@example.com" },
  {
    id: "acc-4",
    provider: "google",
    displayName: "accounts-payable-department-and-receipts@long-company-name.example",
  },
  { id: "acc-5", provider: "google", displayName: "old-address-from-school@example.net" },
  { id: "acc-6", provider: "google", displayName: "shop@example.org" },
];

type Fake = {
  readonly accounts?: readonly Account[];
  readonly connect?: () => Promise<OutputOf<"accounts.connect">>;
  readonly dark?: boolean;
  readonly locale?: "fr" | "ja";
};

const never = () => new Promise<never>(() => undefined);

const fakeWorker = (fake: Fake) => {
  const accounts = fake.accounts ?? TWO;
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), {
    procedures: {
      "app.state": () => ({
        status: "ready" as const,
        hasConnectedAccount: true,
        needsReauth: accounts.length > 4 ? [{ accountId: "acc-5", provider: "google" }] : [],
      }),
      "device.name": () => "device" as const,
      "accounts.list": () => [...accounts],
      "accounts.connect": () => (fake.connect ?? never)(),
      "accounts.cancelConnect": () => undefined,
      "scan.status": () => [
        { accountId: "acc-2", jobId: "job-1", status: "running" as const, processed: 3120 },
      ],
      "overview.get": () => ({
        scanned: 48210,
        toReview: 10,
        waiting: 0,
        deadlines: 1,
        important: 2,
        oldestWaitingDays: 0,
        cleanable: [
          { category: "promotion" as const, count: 1960, size: 600_000_000 },
          { category: "notification" as const, count: 2830, size: 90_000_000 },
        ],
        figures: {
          archived: 0,
          savedCount: 0,
          savedSize: 0,
          deletableSize: 0,
          unsubscribed: 0,
          totalSize: 2_400_000_000,
          mailboxSize: 1_900_000_000,
        },
      }),
      "activity.started": () => ({ started: true }),
      "review.senders": () => ({ total: 0, items: [], nextCursor: null, asOf: "" }),
      "mailbox.unclassified": () => 0,
      "mailbox.topics": () => [],
      "mailbox.types": () => ({
        personal: 9000,
        transactional: 7000,
        notification: 12_000,
        newsletter: 9000,
        promotion: 11_210,
      }),
      "overview.mailbox": () => ({
        months: [],
        types: [],
        accounts: [
          { accountId: "acc-1", emails: 48210, size: 0 },
          { accountId: "acc-3", emails: 2175, size: 0 },
          { accountId: "acc-4", emails: 12904, size: 0 },
        ],
      }),
      "settings.get": () => ({
        autonomy: "suggest" as const,
        capabilities: {
          "catch-what-matters": true,
          declutter: true,
          organize: true,
          "save-documents": true,
        },
        notifications: true,
        theme: fake.dark === true ? ("dark" as const) : ("light" as const),
        locale: fake.locale ?? "en",
      }),
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  return createRpcClient(fromDomPort(port1));
};

const Accounts = ({ path, fake = {} }: { path: string; fake?: Fake }) => {
  const client = fakeWorker(fake);
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  return <App workerClient={client} router={router} />;
};

const width = (px: number) => (Story: () => ReactElement) => (
  <div style={{ width: px, maxWidth: "100%", height: "100vh" }}>
    <Story />
  </div>
);

const waitFor = async <T,>(read: () => T | null | undefined): Promise<T> => {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const value = read();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Not rendered");
};

const openSwitcher = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const trigger = await waitFor(() =>
    canvasElement.querySelector<HTMLButtonElement>("[data-slot=account-switcher-trigger]"),
  );
  trigger.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
};

const clickGmail = async () => {
  const button = await waitFor(() =>
    Array.from(document.querySelectorAll<HTMLButtonElement>("[role=dialog] button")).find((b) =>
      b.textContent?.includes("Gmail"),
    ),
  );
  button.click();
};

export default { title: "Screens/Accounts", parameters: { layout: "fullscreen" } };

export const Switcher = { render: () => <Accounts path="/settings" />, play: openSwitcher };
export const SwitcherSix = {
  render: () => <Accounts path="/settings" fake={{ accounts: SIX }} />,
  play: openSwitcher,
};
export const SwitcherSixDark = {
  render: () => <Accounts path="/settings" fake={{ accounts: SIX, dark: true }} />,
  play: openSwitcher,
};
export const AddAccount = { render: () => <Accounts path="/settings?add=true" /> };
export const AddAccountWaiting = { ...AddAccount, play: clickGmail };
export const AddAccountAlreadyConnected = {
  render: () => (
    <Accounts
      path="/settings?add=true"
      fake={{ connect: async () => ({ status: "already-connected", accountId: "acc-1" }) }}
    />
  ),
  play: clickGmail,
};
export const AddAccountFailed = {
  render: () => (
    <Accounts
      path="/settings?add=true"
      fake={{ connect: async () => ({ status: "failed", reason: "provider-failed" }) }}
    />
  ),
  play: clickGmail,
};
export const AddAccountSix = {
  render: () => <Accounts path="/settings?add=true" fake={{ accounts: SIX }} />,
  decorators: [width(720)],
};
export const AddAccountPhone = {
  render: () => <Accounts path="/settings?add=true" fake={{ accounts: SIX }} />,
  decorators: [width(390)],
};
export const AddAccountDark = {
  render: () => <Accounts path="/settings?add=true" fake={{ dark: true }} />,
};
export const SwitcherFrench = {
  render: () => <Accounts path="/settings" fake={{ accounts: SIX, locale: "fr" }} />,
  play: openSwitcher,
};
export const AddAccountJapanese = {
  render: () => <Accounts path="/settings?add=true" fake={{ accounts: SIX, locale: "ja" }} />,
};
export const OverviewAlongside = { render: () => <Accounts path="/overview" /> };
export const OverviewAlongsideDark = {
  render: () => <Accounts path="/overview" fake={{ dark: true }} />,
};
export const OverviewAlongsideNarrow = {
  render: () => (
    <Accounts
      path="/overview"
      fake={{ accounts: [TWO[0] as Account, { ...(SIX[3] as Account), id: "acc-2" }] }}
    />
  ),
  decorators: [width(720)],
};
export const OverviewAlongsidePhone = { ...OverviewAlongsideNarrow, decorators: [width(390)] };
export const OverviewAlongsideFrench = {
  render: () => <Accounts path="/overview" fake={{ locale: "fr" }} />,
};
export const OverviewAlongsideJapanese = {
  render: () => <Accounts path="/overview" fake={{ locale: "ja" }} />,
};
