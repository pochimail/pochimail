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

// An action reads the senders' emails, then acts: more round trips than a slow CI runner finishes in a second.
configure({ asyncUtilTimeout: 5000 });

// Sonner keeps its toasts in a module-wide store and replays the active ones to every new Toaster: dismiss them so a test never starts with the last one's toast.
afterEach(() => {
  toast.dismiss();
  cleanup();
});

type List = OutputOf<"review.senders">;
const row = (key: string, extra: Partial<List["items"][number]> = {}) => ({
  accountId: "a1",
  senderKey: key,
  domain: `${key}.example` as string | null,
  senders: 1,
  messageId: `msg-${key}`,
  emails: 2,
  firstAt: "2026-01-05T10:00:00.000Z",
  lastAt: "2026-03-05T10:00:00.000Z",
  sizeBytes: 1_000_000,
  protectedMail: false,
  hasProtected: false,
  canUnsubscribe: true,
  suspicious: false,
  kept: false,
  opened: 0,
  confidence: "sure" as const,
  actionableEmails: 2,
  actionableBytes: 1_000_000 as number | null,
  ...extra,
});
const ok = (items: ReturnType<typeof row>[], total = items.length): List => ({
  total,
  items,
  nextCursor: null,
});
/** Each sender's emails, as the worker lists them for an action: two per sender. */
const emailsOf = (key: string) => [`${key}-a`, `${key}-b`];

const setup = (
  list: List | ((input: InputOf<"review.senders">) => List),
  path = "/type/newsletter",
  options: { names?: "offline" } = {},
) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const applied: InputOf<"cleanup.apply">[] = [];
  const undone: InputOf<"cleanup.undo">[] = [];
  const retyped: InputOf<"cleanup.retype">[] = [];
  const asked: InputOf<"review.senders">[] = [];
  const messaged: InputOf<"review.senderMessages">[] = [];
  serveRpc(fromDomPort(port2), {
    procedures: {
      "accounts.list": () => [{ id: "a1", provider: "google" as const, displayName: "Account" }],
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 3,
        promotion: 0,
      }),
      "mailbox.topics": () => [{ id: "t1", name: "Travel", count: 2 }],
      "scan.status": () => [],
      "review.senders": (input) => {
        asked.push(input);
        return typeof list === "function" ? list(input) : list;
      },
      "review.indexSenders": () => ({ indexed: 0 }),
      "review.senderMessages": (input) => {
        messaged.push(input);
        return {
          messageIds: "senderKeys" in input ? input.senderKeys.flatMap(emailsOf) : [],
          more: false,
        };
      },
      "review.senderNames": ({ messageIds }) =>
        options.names === "offline"
          ? { status: "offline" as const }
          : {
              status: "ok" as const,
              names: messageIds.map((messageId) => ({
                messageId,
                name: `Sender ${messageId.replace("msg-", "")}`,
              })),
            },
      "cleanup.apply": (input) => {
        applied.push(input);
        return {
          batchId: "b1",
          applied: input.messageIds.length,
          queued: 0,
          refused: 0,
          failed: 0,
        };
      },
      "cleanup.retype": (input) => {
        retyped.push(input);
        return {
          moved: input.messageIds.length,
          previous: [{ type: "newsletter" as const, messageIds: input.messageIds }],
        };
      },
      "cleanup.undo": (input) => {
        undone.push(input);
        return { undone: 1, alreadyUndone: 0, irreversible: 0, notApplied: 0, failed: 0 };
      },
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
    subscriptions: { "app.events": () => undefined, "scan.progress": () => undefined },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  return { applied, undone, retyped, asked, messaged };
};

const checkbox = async (name: string) =>
  within((await screen.findByText(name)).closest("label") as HTMLElement).getByRole("checkbox");

describe("review lists (#133-#137)", () => {
  // Guards: a recommendation that opens the whole section, unfiltered and with nothing picked, because nothing reads the `review` param.
  it("opens a recommendation's list filtered by the worker to what it described, with those rows picked", async () => {
    const user = userEvent.setup();
    setup(
      (input) =>
        input.review === "unsubscribe"
          ? ok([row("1")], 2)
          : ok([row("1"), row("2", { canUnsubscribe: false }), row("3", { kept: true })]),
      "/type/newsletter?review=unsubscribe",
    );
    expect(await (await checkbox("Sender 1")).getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByText("Sender 2")).toBeNull();
    expect(await screen.findByText(/2 emails from senders you can unsubscribe from/u)).toBeTruthy();
    expect(screen.getByText("1 picked")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Show everything" }));
    expect(await screen.findByText("Sender 2")).toBeTruthy();
    expect(screen.getByText("0 picked")).toBeTruthy();
  });

  // Guards: a filtered list that fetches every page on its own, so a big mailbox loads thousands of rows nobody scrolled to.
  it("loads one page of a filtered list and the next only when asked", async () => {
    const user = userEvent.setup();
    const { asked } = setup(
      (input) =>
        input.cursor === undefined
          ? { total: 4, items: [row("1"), row("2")], nextCursor: "1" }
          : ok([row("3"), row("4")]),
      "/type/newsletter?review=delete",
    );
    await screen.findByText("Sender 1");
    expect(asked.map((input) => [input.review, input.cursor])).toEqual([["delete", undefined]]);

    await user.click(screen.getByRole("button", { name: "Show more" }));
    expect(await screen.findByText("Sender 3")).toBeTruthy();
    expect(asked.map((input) => input.cursor)).toEqual([undefined, "1"]);
  });

  // Guards: a recommendation's filter following the person to the next type they open from the sidebar.
  it("drops the recommendation's filter when another type is opened from the sidebar", async () => {
    const user = userEvent.setup();
    setup(ok([row("1"), row("2")]), "/type/newsletter?review=unsubscribe");
    await screen.findByRole("button", { name: "Show everything" });
    await user.click(screen.getByRole("link", { name: /Promotions/u }));
    await screen.findByText("Sender 1");
    expect(screen.queryByRole("button", { name: "Show everything" })).toBeNull();
  });

  // Guards: an action on a recommendation's list that reads the senders' emails unfiltered, so it reaches mail the recommendation never described.
  it("reads a filtered list's emails with the same filter when an action is applied", async () => {
    const user = userEvent.setup();
    const { applied, messaged } = setup(ok([row("1")]), "/type/newsletter?review=delete");
    await screen.findByText("Sender 1");
    await user.click(screen.getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(applied).toHaveLength(1));
    expect(messaged).toEqual([
      { accountId: "a1", type: "newsletter", review: "delete", senderKeys: ["1"] },
    ]);
    expect(await screen.findByText(/Archived/u)).toBeTruthy();
  });

  // Guards: a section listing individual emails or their subjects, hiding the count and date, or hiding the Suspicious flag.
  it("lists one row per sender with its count and date, flags the suspicious one, and shows no subject", async () => {
    setup(ok([row("1"), row("2", { suspicious: true }), row("3")]), "/type/notification");
    expect(await screen.findByText("Sender 1")).toBeTruthy();
    expect(screen.getByText("Sender 3")).toBeTruthy();
    expect(screen.getAllByText(/2 emails/u)).toHaveLength(3);
    expect(screen.getAllByText(/Mar 5, 2026/u)).toHaveLength(3);
    expect(screen.getAllByText(/Suspicious/u)).toHaveLength(1);
    expect(screen.queryByText("Nothing to clean here")).toBeNull();
  });

  // Guards: a list held back by names it has not got, or an "Unknown sender" flash where the domain is known.
  it("shows the domain when no name can be read, never 'Unknown sender'", async () => {
    setup(ok([row("1")]), "/type/newsletter", { names: "offline" });
    expect(await screen.findByText("1.example")).toBeTruthy();
    expect(screen.getByText(/2 emails/u)).toBeTruthy();
    expect(screen.queryByText("Unknown sender")).toBeNull();
  });

  // Guards: one company listed once per address (the same sender shown three times), or a protected address splitting the row.
  it("shows one row for a company with several addresses, protected in part", async () => {
    setup(ok([row("1", { senders: 3, emails: 6, hasProtected: true })]));
    expect(await screen.findAllByRole("checkbox")).toHaveLength(1);
    expect(screen.getByText(/3 addresses/u)).toBeTruthy();
    expect(screen.getByText(/Protected/u)).toBeTruthy();
    expect(await checkbox("Sender 1")).not.toHaveProperty("disabled", true);
  });

  // Guards: a protected sender picked for the person, or reachable by Pick all.
  it("never pre-selects a protected sender, and Pick all skips it", async () => {
    const user = userEvent.setup();
    setup(ok([row("1"), row("2", { protectedMail: true })]));
    expect((await checkbox("Sender 1")).getAttribute("data-state")).toBe("unchecked");
    expect((await checkbox("Sender 2")).hasAttribute("disabled")).toBe(true);
    await user.click(screen.getByRole("button", { name: "Pick all I may clean" }));
    expect((await checkbox("Sender 1")).getAttribute("data-state")).toBe("checked");
    expect((await checkbox("Sender 2")).getAttribute("data-state")).toBe("unchecked");
  });

  // Guards: Delete touching mail before the person confirms, or one confirm reaching only part of a sender's emails.
  it("moves every email of the picked senders to the Trash only after the confirmation, in one call", async () => {
    const user = userEvent.setup();
    const { applied } = setup(ok([row("1"), row("2")]));
    await user.click(await checkbox("Sender 1"));
    await user.click(await checkbox("Sender 2"));
    await user.click(screen.getByRole("button", { name: "Move to Trash" }));
    expect(await screen.findByText("Move 4 emails to the Trash?")).toBeTruthy();
    expect(screen.getByText("2 MB")).toBeTruthy();
    expect(applied).toEqual([]);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Move to Trash" }),
    );
    await waitFor(() =>
      expect(applied).toEqual([
        {
          accountId: "a1",
          kind: "trash",
          messageIds: ["1-a", "1-b", "2-a", "2-b"],
          confirmed: true,
        },
      ]),
    );
    // The toast comes after the call: waiting for it keeps it from landing in the next test's Toaster.
    expect(await screen.findByText("Moved 4 emails to the Trash")).toBeTruthy();
  });

  // Guards: an archive that cannot be taken back from the toast.
  it("archives at once and Undo from the toast undoes that batch", async () => {
    const user = userEvent.setup();
    const { applied, undone } = setup(ok([row("1")]));
    await user.click(await checkbox("Sender 1"));
    await user.click(screen.getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(applied[0]?.kind).toBe("archive"));
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => expect(undone).toEqual([{ batchId: "b1" }]));
  });

  // Guards: a label applied without the chosen topic's name.
  it("adds the selection to a topic as a provider label", async () => {
    const user = userEvent.setup();
    const { applied } = setup(ok([row("1")]));
    await user.click(await checkbox("Sender 1"));
    await user.click(screen.getByRole("button", { name: "Add to a topic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Travel" }));
    await waitFor(() =>
      expect(applied).toEqual([
        {
          accountId: "a1",
          kind: "label",
          label: "Travel",
          messageIds: ["1-a", "1-b"],
          confirmed: true,
        },
      ]),
    );
    expect(await screen.findByText("Added 2 emails to the topic")).toBeTruthy();
  });

  // Guards: a move offering the type it is already in, one that teaches the wrong type, or one that cannot be taken back.
  it("moves the selection to another type from a menu of the other four, and Undo moves it back", async () => {
    const user = userEvent.setup();
    const { retyped } = setup(ok([row("1"), row("2")]));
    await user.click(await checkbox("Sender 1"));
    await user.click(screen.getByRole("button", { name: "Move to…" }));
    expect((await screen.findAllByRole("menuitem")).map((i) => i.textContent)).toEqual([
      "Personal",
      "Transactional",
      "Alert emails",
      "Promotions",
    ]);
    await user.click(screen.getByRole("menuitem", { name: "Promotions" }));
    await waitFor(() =>
      expect(retyped).toEqual([{ accountId: "a1", type: "promotion", messageIds: ["1-a", "1-b"] }]),
    );
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(retyped.at(-1)).toEqual({
        accountId: "a1",
        type: "newsletter",
        messageIds: ["1-a", "1-b"],
      }),
    );
  });

  // Guards: an unsubscribe sent before the confirmation, one that hides it cannot be undone, or one offering an Undo.
  it("unsubscribes only after a confirmation that says it cannot be undone, and offers no Undo", async () => {
    const user = userEvent.setup();
    const { applied } = setup(ok([row("1")]));
    await user.click(await checkbox("Sender 1"));
    await user.click(screen.getByRole("button", { name: "Unsubscribe" }));
    expect(await screen.findByText("This can’t be undone.")).toBeTruthy();
    expect(applied).toEqual([]);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Unsubscribe" }),
    );
    await waitFor(() =>
      expect(applied).toEqual([
        { accountId: "a1", kind: "unsubscribe", messageIds: ["1-a", "1-b"], confirmed: true },
      ]),
    );
    const toast = (await screen.findByText(/Unsubscribed from/u)).closest("li") as HTMLElement;
    expect(within(toast).queryByRole("button")).toBeNull();
  });
});
