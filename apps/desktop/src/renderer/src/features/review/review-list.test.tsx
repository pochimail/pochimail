// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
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

afterEach(cleanup);

type List = OutputOf<"review.list">;
const row = (
  id: string,
  extra: Partial<Extract<List, { status: "ok" }>["items"][number]> = {},
) => ({
  id,
  accountId: "a1",
  subject: `Subject ${id}`,
  snippet: "",
  sizeBytes: 1_000_000,
  protectedMail: false,
  suspicious: false,
  archived: false,
  kept: false,
  explanation: { reason: null },
  ...extra,
});
const ok = (items: ReturnType<typeof row>[], total = items.length): List => ({
  status: "ok",
  total,
  items,
  nextCursor: null,
});

const setup = (list: List, path = "/type/newsletter") => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const applied: InputOf<"cleanup.apply">[] = [];
  const undone: InputOf<"cleanup.undo">[] = [];
  const retyped: InputOf<"cleanup.retype">[] = [];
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
      "review.list": () => list,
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
  return { applied, undone, retyped };
};

const checkbox = async (subject: string) =>
  within((await screen.findByText(subject)).closest("label") as HTMLElement).getByRole("checkbox");

describe("review lists (#133-#137)", () => {
  // Guards: a section whose sidebar count is not zero saying "Nothing to clean here" (the Alerts bug), or hiding the Suspicious flag.
  it("lists every email the sidebar counts and flags the suspicious one", async () => {
    setup(ok([row("1"), row("2", { suspicious: true }), row("3")]), "/type/notification");
    expect(await screen.findByText("Subject 1")).toBeTruthy();
    expect(screen.getByText("Subject 3")).toBeTruthy();
    expect(screen.getAllByText(/Suspicious/u)).toHaveLength(1);
    expect(screen.queryByText("Nothing to clean here")).toBeNull();
  });

  // Guards: a row that says nothing about why it is here, or one that names the sender instead of a reason.
  it("says why an email is filed here, in words, and says nothing for an older decision", async () => {
    setup(
      ok([
        row("1", { explanation: { reason: "rules.newsletter-sender" } }),
        row("2", { explanation: { reason: null } }),
      ]),
    );
    expect(await screen.findByText(/Looks like a newsletter, by its sender/)).toBeTruthy();
    expect(screen.getAllByText(/Looks like/)).toHaveLength(1);
  });

  // Guards: a protected email picked for the person, or reachable by Pick all.
  it("never pre-selects a protected email, and Pick all skips it", async () => {
    const user = userEvent.setup();
    setup(ok([row("1"), row("2", { protectedMail: true })]));
    expect((await checkbox("Subject 1")).getAttribute("data-state")).toBe("unchecked");
    expect((await checkbox("Subject 2")).hasAttribute("disabled")).toBe(true);
    await user.click(screen.getByRole("button", { name: "Pick all I may clean" }));
    expect((await checkbox("Subject 1")).getAttribute("data-state")).toBe("checked");
    expect((await checkbox("Subject 2")).getAttribute("data-state")).toBe("unchecked");
  });

  // Guards: Delete touching mail before the person confirms, or one confirm applying only part of the picks.
  it("moves to the Trash only after the confirmation, in one call for the whole selection", async () => {
    const user = userEvent.setup();
    const { applied } = setup(ok([row("1"), row("2")]));
    await user.click(await checkbox("Subject 1"));
    await user.click(await checkbox("Subject 2"));
    await user.click(screen.getByRole("button", { name: "Move to Trash" }));
    expect(await screen.findByText("Move 2 emails to the Trash?")).toBeTruthy();
    expect(screen.getByText("2 MB")).toBeTruthy();
    expect(applied).toEqual([]);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Move to Trash" }),
    );
    await waitFor(() =>
      expect(applied).toEqual([
        { accountId: "a1", kind: "trash", messageIds: ["1", "2"], confirmed: true },
      ]),
    );
  });

  // Guards: an archive that cannot be taken back from the toast.
  it("archives at once and Undo from the toast undoes that batch", async () => {
    const user = userEvent.setup();
    const { applied, undone } = setup(ok([row("1")]));
    await user.click(await checkbox("Subject 1"));
    await user.click(screen.getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(applied[0]?.kind).toBe("archive"));
    const [undo] = await screen.findAllByRole("button", { name: "Undo" });
    if (undo === undefined) throw new Error("no Undo button");
    await user.click(undo);
    await waitFor(() => expect(undone).toEqual([{ batchId: "b1" }]));
  });

  // Guards: a label applied without the chosen topic's name.
  it("adds the selection to a topic as a provider label", async () => {
    const user = userEvent.setup();
    const { applied } = setup(ok([row("1")]));
    await user.click(await checkbox("Subject 1"));
    await user.click(screen.getByRole("button", { name: "Add to a topic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Travel" }));
    await waitFor(() =>
      expect(applied).toEqual([
        { accountId: "a1", kind: "label", label: "Travel", messageIds: ["1"], confirmed: true },
      ]),
    );
  });

  // Guards: a move offering the type it is already in, one that teaches the wrong type, or one that cannot be taken back.
  it("moves the selection to another type from a menu of the other four, and Undo moves it back", async () => {
    const user = userEvent.setup();
    const { retyped } = setup(ok([row("1"), row("2")]));
    await user.click(await checkbox("Subject 1"));
    await user.click(screen.getByRole("button", { name: "Move to…" }));
    expect((await screen.findAllByRole("menuitem")).map((i) => i.textContent)).toEqual([
      "Personal",
      "Transactional",
      "Alert emails",
      "Promotions",
    ]);
    await user.click(screen.getByRole("menuitem", { name: "Promotions" }));
    await waitFor(() =>
      expect(retyped).toEqual([{ accountId: "a1", type: "promotion", messageIds: ["1"] }]),
    );
    const [undo] = await screen.findAllByRole("button", { name: "Undo" });
    if (undo === undefined) throw new Error("no Undo button");
    await user.click(undo);
    await waitFor(() =>
      expect(retyped.at(-1)).toEqual({ accountId: "a1", type: "newsletter", messageIds: ["1"] }),
    );
  });

  // Guards: an unsubscribe sent before the confirmation, one that hides it cannot be undone, or one offering an Undo.
  it("unsubscribes only after a confirmation that says it cannot be undone, and offers no Undo", async () => {
    const user = userEvent.setup();
    const { applied } = setup(ok([row("1")]));
    await user.click(await checkbox("Subject 1"));
    await user.click(screen.getByRole("button", { name: "Unsubscribe" }));
    expect(await screen.findByText("This can’t be undone.")).toBeTruthy();
    expect(applied).toEqual([]);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Unsubscribe" }),
    );
    await waitFor(() =>
      expect(applied).toEqual([
        { accountId: "a1", kind: "unsubscribe", messageIds: ["1"], confirmed: true },
      ]),
    );
    const toast = (await screen.findByText(/Unsubscribed from/u)).closest("li") as HTMLElement;
    expect(within(toast).queryByRole("button")).toBeNull();
  });

  // Guards: an offline list pretending to be empty, or showing what it could not read.
  it("offline shows the count only", async () => {
    setup({ status: "offline", total: 3 });
    expect(await screen.findByText("Needs a connection")).toBeTruthy();
    expect(screen.getByText(/these 3 emails/u)).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
