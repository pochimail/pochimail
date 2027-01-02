// @vitest-environment jsdom

import { offered } from "@pochimail/providers/registry";
import { Dialog, DialogContent } from "@pochimail/ui/components/dialog";
import { I18nProvider } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { PasswordSignIn } from "./password-dialog.tsx";
import { WorkerClientProvider } from "./worker-context.tsx";

afterEach(cleanup);

// Guards: "Another provider" asking an iCloud or Yahoo address for a server, or sending a typed one.
it("takes a known address typed under Another provider as that provider", async () => {
  const sent: InputOf<"accounts.connect">[] = [];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "accounts.list": () => [],
      "accounts.passwordPreset": ({ address }) => ({
        provider: address.endsWith("@icloud.com") ? "icloud" : null,
      }),
      "accounts.connect": (input) => {
        sent.push(input);
        return { status: "failed", reason: "unreachable" };
      },
      "accounts.cancelConnect": () => undefined,
    },
    subscriptions: {},
  });
  render(
    <I18nProvider locale="en">
      <QueryClientProvider client={new QueryClient()}>
        <WorkerClientProvider client={createRpcClient(fromDomPort(port1))}>
          <Dialog open>
            <DialogContent aria-describedby={undefined}>
              <PasswordSignIn choice="imap" onBack={() => {}} onConnected={async () => {}} />
            </DialogContent>
          </Dialog>
        </WorkerClientProvider>
      </QueryClientProvider>
    </I18nProvider>,
  );
  const user = userEvent.setup();
  const address = await screen.findByLabelText("Email address");
  expect(screen.getByLabelText("IMAP server")).toBeDefined();
  await user.type(address, "owner@icloud.com");
  await screen.findByRole("heading", { name: "Connect iCloud Mail" });
  expect(screen.queryByLabelText("IMAP server")).toBeNull();
  expect(screen.getByRole("button", { name: /Open account\.apple\.com/ })).toBeDefined();
  await user.type(screen.getByLabelText("App-specific password"), "made-up");
  await user.click(screen.getByRole("button", { name: "Connect" }));
  await screen.findByRole("alert");
  expect(sent).toEqual([{ provider: "icloud", address: "owner@icloud.com", password: "made-up" }]);
});

async function typeUnderOther(typed: string, outlook: boolean) {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "accounts.passwordPreset": () => ({ provider: null }),
      "accounts.providers": () => ({ available: offered(() => outlook) }),
      "accounts.cancelConnect": () => undefined,
    },
    subscriptions: {},
  });
  const queries = new QueryClient();
  render(
    <I18nProvider locale="en">
      <QueryClientProvider client={queries}>
        <WorkerClientProvider client={createRpcClient(fromDomPort(port1))}>
          <Dialog open>
            <DialogContent aria-describedby={undefined}>
              <PasswordSignIn choice="imap" onBack={() => {}} onConnected={async () => {}} />
            </DialogContent>
          </Dialog>
        </WorkerClientProvider>
      </QueryClientProvider>
    </I18nProvider>,
  );
  const user = userEvent.setup();
  const address = await screen.findByLabelText("Email address");
  await user.type(address, typed);
  return { user, address, queries };
}

// Guards: a Gmail or Outlook address left with only "the server refused it".
it("points a Gmail or Outlook address to its own sign-in", async () => {
  const { user, address } = await typeUnderOther("owner@gmail.com", true);
  await screen.findByText("For Gmail addresses, go back and choose Gmail.");
  await user.clear(address);
  await user.type(address, "owner@hotmail.co.uk");
  await screen.findByText("For Outlook addresses, go back and choose Outlook.");
});

// Guards: a build without Outlook telling people to choose a menu entry it does not have.
it("says an Outlook address cannot connect yet in a build without Outlook", async () => {
  await typeUnderOther("owner@outlook.com", false);
  await screen.findByText("I can’t connect Outlook addresses yet.");
});

// Guards: an address of any other provider being sent away from the server fields.
it("points no other address anywhere", async () => {
  const { queries } = await typeUnderOther("owner@example.com", true);
  await waitFor(() => expect(queries.getQueryData(queryKeys.providers())).toBeDefined());
  expect(screen.queryByRole("status")).toBeNull();
});

// Guards: a server that refused or throttled a sign-in being told as one that was not reached.
it("names the provider that could not finish a password sign-in", async () => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "accounts.connect": () => ({ status: "failed", reason: "provider-failed" }),
      "accounts.cancelConnect": () => undefined,
    },
    subscriptions: {},
  });
  render(
    <I18nProvider locale="en">
      <QueryClientProvider client={new QueryClient()}>
        <WorkerClientProvider client={createRpcClient(fromDomPort(port1))}>
          <Dialog open>
            <DialogContent aria-describedby={undefined}>
              <PasswordSignIn choice="yahoo" onBack={() => {}} onConnected={async () => {}} />
            </DialogContent>
          </Dialog>
        </WorkerClientProvider>
      </QueryClientProvider>
    </I18nProvider>,
  );
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email address"), "owner@yahoo.com");
  await user.type(screen.getByLabelText("App password"), "made-up");
  await user.click(screen.getByRole("button", { name: "Connect" }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "I couldn’t finish signing in with Yahoo Mail.",
  );
});
