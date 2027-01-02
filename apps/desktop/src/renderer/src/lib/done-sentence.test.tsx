// @vitest-environment jsdom

import { I18nProvider } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import type { SectionRow } from "#shared/plan-runner.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { DoneSentence } from "./done-sentence.tsx";
import { WorkerClientProvider } from "./worker-context.tsx";

afterEach(cleanup);

// Guards: a long list of failures filling the panel with names, or hiding how many there are.
it("names five senders still subscribed and counts the others", async () => {
  const asked: string[] = [];
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: {
      "review.senderNames": ({ messageIds }) => {
        asked.push(...messageIds);
        return {
          status: "ok",
          names: messageIds.map((messageId) => ({ messageId, name: `Sender ${messageId}` })),
        };
      },
    },
    subscriptions: {},
  });
  const rows = [1, 2, 3, 4, 5, 6, 7].map(
    (n) => ({ accountId: "a1", messageId: `m${n}`, domain: null }) as SectionRow,
  );
  const outcome = {
    moved: 0,
    waiting: 0,
    unsubscribed: 0,
    notUnsubscribed: rows,
    kept: 0,
    left: 0,
    batchIds: [],
    done: [],
    finalUnsubscribes: 0,
    failed: false,
  };
  render(
    <I18nProvider locale="en">
      <QueryClientProvider client={new QueryClient()}>
        <WorkerClientProvider client={createRpcClient(fromDomPort(port1))}>
          <DoneSentence outcome={outcome} undo={undefined} onUndo={() => {}} />
        </WorkerClientProvider>
      </QueryClientProvider>
    </I18nProvider>,
  );
  await screen.findByText(
    /Not unsubscribed from: Sender m1, Sender m2, Sender m3, Sender m4, Sender m5 and 2 more\./u,
  );
  expect(asked).toEqual(["m1", "m2", "m3", "m4", "m5"]);
});

// Guards: a Keep reported as a move of nothing, or a run that did nothing leaving an empty line.
it.each([
  ["en", 1, "1 sender kept. Its email stays where it is."],
  ["en", 2, "2 senders kept. Their email stays where it is."],
  ["fr", 1, "1 expéditeur conservé. Ses e-mails restent à leur place."],
  ["fr", 2, "2 expéditeurs conservés. Leurs e-mails restent à leur place."],
  ["ja", 2, "2件の送信元を残しました。メールはそのままです。"],
  ["en", 0, "Done. Nothing changed."],
  ["fr", 0, "Terminé. Rien n’a changé."],
  ["ja", 0, "完了しました。変更はありません。"],
] as const)("says in %s what a run keeping %i senders did", async (locale, kept, line) => {
  const { port1 } = new MessageChannel();
  const outcome = {
    moved: 0,
    waiting: 0,
    unsubscribed: 0,
    notUnsubscribed: [],
    kept,
    left: 0,
    batchIds: [],
    done: [],
    finalUnsubscribes: 0,
    failed: false,
  };
  const { container } = render(
    <I18nProvider locale={locale}>
      <QueryClientProvider client={new QueryClient()}>
        <WorkerClientProvider client={createRpcClient(fromDomPort(port1))}>
          <DoneSentence outcome={outcome} undo={undefined} onUndo={() => {}} />
        </WorkerClientProvider>
      </QueryClientProvider>
    </I18nProvider>,
  );
  await screen.findByText(line);
  expect(container.textContent?.trim()).toBe(line);
});
