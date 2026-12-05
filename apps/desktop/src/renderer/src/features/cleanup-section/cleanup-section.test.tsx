// @vitest-environment jsdom

import { toast } from "@pochimail/ui/components/sonner";
import { cleanup, configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { App } from "../../app/app.tsx";
import { createAppRouter } from "../../router.tsx";

Element.prototype.setPointerCapture ??= () => undefined;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => undefined;

configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  toast.dismiss();
  cleanup();
});

type Row = OutputOf<"review.senders">["items"][number];
const row = (key: string, over: Partial<Row> = {}): Row => ({
  accountId: "a1",
  senderKey: `d:${key}.example`,
  domain: `${key}.example`,
  senders: 1,
  messageId: `msg-${key}`,
  emails: 10,
  firstAt: "2026-01-05T10:00:00.000Z",
  lastAt: "2026-03-05T10:00:00.000Z",
  sizeBytes: 1_000_000,
  protectedMail: false,
  hasProtected: false,
  canUnsubscribe: true,
  suspicious: false,
  kept: false,
  opened: 0,
  confidence: "sure",
  actionableEmails: 10,
  actionableBytes: 1_000_000,
  ...over,
});

const GROUPS: Record<Row["confidence"], Row[]> = {
  sure: [row("sure1"), row("sure2")],
  call: [row("call", { confidence: "call", opened: 3, actionableEmails: 6 })],
  kept: [],
  protected: [row("prot", { confidence: "protected", hasProtected: true, emails: 8 })],
};
const totalsOf = (rows: Row[]) => ({
  senders: rows.length,
  emails: rows.reduce((sum, r) => sum + r.emails, 0),
  sizeBytes: rows.length === 0 ? null : rows.reduce((sum, r) => sum + (r.sizeBytes ?? 0), 0),
  unsubscribable: rows.filter((r) => r.canUnsubscribe && !r.kept).length,
});

const setup = (path: string) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const applied: InputOf<"cleanup.apply">[] = [];
  const messaged: InputOf<"review.senderMessages">[] = [];
  const listed: InputOf<"review.senders">[] = [];
  serveRpc(fromDomPort(port2), {
    procedures: {
      "accounts.list": () => [
        { id: "a1", provider: "google" as const, displayName: "owner@example.test" },
      ],
      "mailbox.types": () => ({
        personal: 4,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 38,
      }),
      "mailbox.topics": () => [],
      "mailbox.unclassified": () => 0,
      "scan.status": () => [],
      "review.indexSenders": () => ({ indexed: 0 }),
      "review.section": () => ({
        sure: totalsOf(GROUPS.sure),
        call: totalsOf(GROUPS.call),
        kept: totalsOf(GROUPS.kept),
        protected: totalsOf(GROUPS.protected),
      }),
      "review.senders": (input) => {
        listed.push(input);
        const items =
          input.confidence === undefined ? Object.values(GROUPS).flat() : GROUPS[input.confidence];
        return { total: items.reduce((sum, r) => sum + r.emails, 0), items, nextCursor: null };
      },
      "review.senderMessages": (input) => {
        messaged.push(input);
        return { messageIds: messaged.length === 1 ? ["m1", "m2"] : [], more: false };
      },
      "review.senderVolume": () => ({ weeks: Array.from({ length: 26 }, (_, i) => i % 3) }),
      "review.senderNames": ({ messageIds }) => ({
        status: "ok" as const,
        names: messageIds.map((messageId) => ({ messageId, name: `Sender ${messageId.slice(4)}` })),
      }),
      "cleanup.apply": (input) => {
        applied.push(input);
        return {
          batchId: `b${applied.length}`,
          applied: input.messageIds.length,
          queued: 0,
          refused: 0,
          failed: 0,
        };
      },
      "cleanup.undo": () => ({
        undone: 1,
        alreadyUndone: 0,
        irreversible: 0,
        notApplied: 0,
        failed: 0,
      }),
    },
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  return { applied, messaged, listed };
};

describe("a cleanup section", () => {
  // Guards: Pochi's pre-picks reaching a sender he is unsure of, or the plan moving a different set than "every sure sender".
  it("pre-picks only the sure senders and confirms them in one inline step, by confidence", async () => {
    const user = userEvent.setup();
    const { applied, messaged } = setup("/type/promotion");
    expect(
      await screen.findByText(/I’d move the mail of the 2 senders you never open/u),
    ).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "List" }));
    const pick = async (name: string) => screen.findByRole("button", { name: `Pick ${name}` });
    expect((await pick("Sender sure1")).getAttribute("aria-pressed")).toBe("true");
    expect((await pick("Sender call")).getAttribute("aria-pressed")).toBe("false");
    const bar = screen.getByRole("region", { name: "Your plan" });
    expect(within(bar).getByText(/2 senders · 20 emails · frees 2 MB/u)).toBeTruthy();

    await user.click(within(bar).getByRole("button", { name: "Review and confirm" }));
    expect(within(bar).getByText(/Move 20 emails to the Trash. This frees 2 MB./u)).toBeTruthy();
    await user.click(within(bar).getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(applied).toHaveLength(1));
    expect(messaged[0]).toEqual({
      accountId: "a1",
      type: "promotion",
      confidence: "sure",
      except: [],
    });
    expect(applied[0]).toMatchObject({ kind: "trash", messageIds: ["m1", "m2"], confirmed: true });
    expect(await screen.findByText(/Done: 2 emails moved/u)).toBeTruthy();
  });

  // Guards: a protected sender picked without its explicit confirm line, or acted on without its protected emails (ADR 0012).
  it("picks a protected sender only after its confirm line, then acts on all its mail", async () => {
    const user = userEvent.setup();
    const { applied, messaged } = setup("/type/promotion");
    await user.click(await screen.findByRole("tab", { name: "List" }));
    await user.click(await screen.findByRole("button", { name: "Show" }));
    const protectedPick = await screen.findByRole("button", { name: "Pick Sender prot" });
    await user.click(protectedPick);
    expect(protectedPick.getAttribute("aria-pressed")).toBe("false");
    await user.click(await screen.findByRole("button", { name: "Pick it anyway" }));
    expect(protectedPick.getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Pick none" }));
    const bar = screen.getByRole("region", { name: "Your plan" });
    await user.click(within(bar).getByRole("button", { name: "Review and confirm" }));
    await user.click(within(bar).getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(applied).toHaveLength(1));
    expect(messaged[0]).toEqual({
      accountId: "a1",
      type: "promotion",
      senderKeys: ["d:prot.example"],
    });
    expect(applied[0]).toMatchObject({ kind: "trash", includeProtected: true });
  });

  // Guards: people mail offered for cleanup: Personal must stay a list to read, with nothing to pick.
  it("shows Personal as a read-only list of senders", async () => {
    setup("/type/personal");
    expect(await screen.findByText("Sender sure1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Pick / })).toBeNull();
    expect(screen.queryByRole("region", { name: "Your plan" })).toBeNull();
  });
});
