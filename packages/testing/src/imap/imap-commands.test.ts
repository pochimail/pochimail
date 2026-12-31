import { type Command, inverseOf } from "@pochimail/actions/model/action";
import {
  type AppliedCommand,
  type MailCommands,
  PartiallyApplied,
} from "@pochimail/actions/ports/mail-commands";
import { FolderOptInRequired } from "@pochimail/imap/errors";
import { idIn } from "@pochimail/imap/mapping";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { ACCOUNT_1, makeIncomingMessage } from "../fixtures.ts";
import { connectImap, createImapHarness, live } from "./imap-harness.ts";

const id = (n: number) => idIn(ACCOUNT_1, `<msg-${n}>`) as MessageId;

const command = (kind: Command["kind"], numbers: number[], label?: string): Command => ({
  kind,
  messageIds: numbers.map(id),
  ...(label === undefined ? {} : { label }),
});

async function filled(options: Parameters<typeof createImapHarness>[0] = {}) {
  const harness = await createImapHarness(options);
  for (const n of [1, 2, 3]) harness.server.add(makeIncomingMessage(n, { opened: n === 1 }));
  return { ...harness, provider: await connectImap(harness.deps) };
}

async function apply(provider: MailCommands, ...commands: Command[]) {
  return unwrap(await provider.applyCommands(commands, live()));
}

const undo = (provider: MailCommands, applied: readonly AppliedCommand[]) =>
  apply(provider, ...applied.flatMap((a) => (a.inverse ? [a.inverse] : [])).reverse());

const ids = (messages: { id: string }[] | undefined) => messages?.map((m) => m.id).sort();
const all = ["msg-1", "msg-2", "msg-3"];

describe("IMAP archive and trash", () => {
  it.each([
    ["MOVE", {}],
    ["the UIDPLUS fallback", { move: false }],
  ])("archives with %s and its inverse restores folder and flags", async (_, options) => {
    // Guards: an undo that leaves mail in Archive or loses its read state.
    const { server, provider } = await filled(options);
    const before = server.folder("INBOX");
    const applied = await apply(provider, command("archive", [1, 2]));
    expect(ids(server.folder("Archive"))).toEqual(["msg-1", "msg-2"]);
    expect(ids(server.folder("INBOX"))).toEqual(["msg-3"]);
    await undo(provider, applied);
    expect(server.folder("Archive")).toEqual([]);
    expect(server.folder("INBOX")?.toSorted((a, b) => a.id.localeCompare(b.id))).toEqual(before);
  });

  it("uses the server's own Archive folder", async () => {
    // Guards: a second Archive folder beside the one the user's other apps use.
    const folders = { "All done": "\\Archive", Trash: "\\Trash" };
    const { server, provider } = await filled({ folders });
    await apply(provider, command("archive", [1]));
    expect(ids(server.folder("All done"))).toEqual(["msg-1"]);
    expect(server.folder("Archive")).toBeUndefined();
  });

  it("puts trashed mail back where each message was", async () => {
    // Guards: undoing a delete that drops archived mail into the inbox.
    const { server, provider } = await filled();
    await apply(provider, command("archive", [1]));
    const applied = await apply(provider, command("trash", [1, 2]));
    expect(ids(server.folder("Trash"))).toEqual(["msg-1", "msg-2"]);
    await undo(provider, applied);
    expect(ids(server.folder("Archive"))).toEqual(["msg-1"]);
    expect(ids(server.folder("INBOX"))).toEqual(["msg-2", "msg-3"]);
  });

  it("keeps the origin of trashed mail through a replay", async () => {
    // Guards: a replayed delete whose undo drops archived mail into the inbox.
    const { server, provider } = await filled();
    await apply(provider, command("archive", [1]));
    await apply(provider, command("trash", [1]));
    await undo(provider, await apply(provider, command("trash", [1])));
    expect(ids(server.folder("Archive"))).toEqual(["msg-1"]);
  });

  it("keeps the origin when the reply to a delete is lost", async () => {
    // Guards: the same, when the server moved the mail but the answer never arrived.
    const { server, provider } = await filled();
    await apply(provider, command("archive", [1]));
    server.failNext("MOVE", "lose-reply");
    const lost = await provider.applyCommands([command("trash", [1])], live());
    expect(lost.ok ? null : lost.error.code).toBe("provider.offline");
    await undo(provider, await apply(provider, command("trash", [1])));
    expect(ids(server.folder("Archive"))).toEqual(["msg-1"]);
  });

  it("fails a replay after a restart instead of guessing where mail came from", async () => {
    // Guards: a made-up inverse in the action log.
    const { server, deps, provider } = await filled();
    await apply(provider, command("archive", [1]));
    await apply(provider, command("trash", [1]));
    const restarted = await connectImap(deps);
    const replay = await restarted.applyCommands([command("trash", [1])], live());
    expect(replay.ok ? null : replay.error.code).toBe("provider.failed");
    expect(ids(server.folder("Trash"))).toEqual(["msg-1"]);
  });

  it("succeeds when a command is replayed", async () => {
    // Guards: a queued action failing after the server had already done it.
    const { server, provider } = await filled();
    await apply(provider, command("archive", [1]));
    await apply(provider, command("archive", [1]));
    expect(ids(server.folder("Archive"))).toEqual(["msg-1"]);
  });

  it("never permanently deletes a message", async () => {
    // Guards: any command, or the MOVE fallback, expunging mail another app flagged for deletion.
    const { server, provider } = await filled({ move: false });
    await apply(provider, command("apply-label", [3], "\\Deleted"));
    await apply(provider, command("archive", [1]), command("trash", [2]));
    await apply(provider, command("trash", [1]), command("untrash", [1]));
    expect(server.total()).toBe(3);
    expect(server.commands.filter((c) => /^EXPUNGE/.test(c))).toEqual([]);
  });

  it("refuses to move on a server where that would take a plain EXPUNGE", async () => {
    // Guards: destroying other messages flagged for deletion on a server without MOVE or UIDPLUS.
    const { server, provider } = await filled({ move: false, uidplus: false });
    const result = await provider.applyCommands([command("trash", [1])], live());
    expect(result.ok ? null : result.error.code).toBe("provider.failed");
    expect(ids(server.folder("INBOX"))).toEqual(all);
    expect(server.commands.join()).not.toMatch(/EXPUNGE|UIDSTORE|UIDCOPY|UIDMOVE/);
  });

  it("creates a Trash folder on a server without one", async () => {
    // Guards: an account that can never delete, or a delete that destroys mail.
    const { server, provider } = await filled({ folders: {} });
    const applied = await apply(provider, command("trash", [1]));
    expect(ids(server.folder("Trash"))).toEqual(["msg-1"]);
    await undo(provider, applied);
    expect(ids(server.folder("INBOX"))?.toSorted()).toEqual(all);
  });

  it("reports what was done when a later command fails", async () => {
    // Guards: moved mail with no log entry to undo it.
    const { server, provider } = await filled();
    const archived = await apply(provider, command("archive", [3]));
    server.failNext("MOVE", "drop");
    const commands = [command("trash", [3, 9]), command("archive", [1])];
    const dropped = await provider.applyCommands(commands, live());
    expect(dropped.ok ? null : dropped.error.code).toBe("provider.offline");
    const partial = await provider.applyCommands(commands, live());
    if (partial.ok || !(partial.error instanceof PartiallyApplied))
      throw new Error("expected a partial result");
    expect(partial.error.applied.map((a) => a.command)).toEqual([command("trash", [3])]);
    await undo(provider, partial.error.applied);
    await undo(provider, archived);
    expect(ids(server.folder("INBOX"))).toEqual(all);
  });
});

describe("IMAP large changes", () => {
  // Every other message, so no server or client can shorten the list to a range.
  const numbers = Array.from({ length: 1100 }, (_, n) => 2 * n + 1);

  async function crowded() {
    const harness = await createImapHarness();
    for (let n = 1; n <= 2 * numbers.length; n++) harness.server.add(makeIncomingMessage(n));
    return { ...harness, provider: await connectImap(harness.deps) };
  }

  /** The most messages one command of this name listed. */
  const sent = (commands: readonly string[], name: string) =>
    commands.filter((c) => c.startsWith(name)).map((c) => c.split(" ")[2]?.split(",").length);

  it.each([
    ["UID MOVE", command("archive", numbers)],
    ["UID MOVE", command("trash", numbers)],
    ["UID STORE", command("apply-label", numbers, "Bills")],
  ])("names at most 500 messages per %s, undo too", async (name, change) => {
    // Guards: a server refusing one long command line, so a large cleanup or its undo does nothing.
    const { server, provider } = await crowded();
    await undo(provider, await apply(provider, change));
    expect(sent(server.commands, name)).toEqual([500, 500, 100, 500, 500, 100]);
    expect(server.folder("INBOX")).toHaveLength(2 * numbers.length);
  });

  it.each([
    ["MOVE", command("archive", numbers)],
    ["STORE", command("apply-label", numbers, "Bills")],
  ] as const)("records the batches done when a later %s fails", async (name, change) => {
    // Guards: changed mail missing from the log, so it cannot be undone and the count is wrong.
    const { server, provider } = await crowded();
    server.failNext(name, "refuse", 1);
    const result = await provider.applyCommands([change], live());
    if (result.ok || !(result.error instanceof PartiallyApplied))
      throw new Error("expected a partial result");
    expect(result.error.applied[0]?.command.messageIds).toHaveLength(500);
    await undo(provider, result.error.applied);
    const inbox = server.folder("INBOX") ?? [];
    expect(inbox).toHaveLength(2 * numbers.length);
    expect(inbox.flatMap((m) => m.flags)).toEqual([]);
  });
});

describe("IMAP organizing", () => {
  it("adds and removes a keyword where the server takes them", async () => {
    // Guards: a label that is moved instead of tagged, or an invalid keyword atom.
    const { server, provider } = await filled();
    const applied = await apply(provider, command("apply-label", [1], "Needs review"));
    expect(server.folder("INBOX")?.[0]?.flags).toEqual(["Needs=20review", "\\Seen"]);
    await undo(provider, applied);
    expect(server.folder("INBOX")?.[0]?.flags).toEqual(["\\Seen"]);
  });

  it("removes the keyword it added to archived mail when undone", async () => {
    // Guards: an undo that takes the folder of the labelled mail for the label.
    const { server, provider } = await filled();
    await apply(provider, command("archive", [1]));
    const applied = await apply(provider, command("apply-label", [1], "Bills"));
    await undo(provider, applied);
    expect(server.folder("Archive")?.[0]?.flags).toEqual(["\\Seen"]);
  });

  it("refuses without keywords until folders are turned on", async () => {
    // Guards: folders appearing in a mailbox whose owner never agreed to them.
    const { server, provider } = await filled({ keywords: false });
    const result = await provider.applyCommands([command("apply-label", [1], "Bills")], live());
    expect(result.ok ? null : result.error).toBeInstanceOf(FolderOptInRequired);
    expect(server.folder("Pochimail/Bills")).toBeUndefined();
  });

  it("leaves mail the user filed where it is, through a folder label and its undo", async () => {
    // Guards: mail pulled out of the user's own folder, or put in the Inbox by an undo.
    const folders = { Projects: undefined, Trash: "\\Trash" };
    const { server, provider } = await filled({ folders, keywords: false, allowFolders: true });
    server.file("msg-2", "Projects");
    const applied = await apply(provider, command("apply-label", [1, 2], "Bills"));
    expect(ids(server.folder("Pochimail/Bills"))).toEqual(["msg-1"]);
    await undo(provider, applied);
    expect(ids(server.folder("Projects"))).toEqual(["msg-2"]);
    expect(ids(server.folder("INBOX"))?.toSorted()).toEqual(["msg-1", "msg-3"]);
  });

  it("organizes into Pochimail folders once allowed, reversibly", async () => {
    // Guards: a label folder outside Pochimail/, or an undo that leaves mail in it.
    const { server, provider } = await filled({ keywords: false, allowFolders: true });
    const applied = await apply(provider, command("apply-label", [1, 2], "Bills/2026"));
    expect(ids(server.folder("Pochimail/Bills-2026"))).toEqual(["msg-1", "msg-2"]);
    const trashed = await apply(provider, command("trash", [2]));
    expect(trashed[0]?.inverse?.label).not.toMatch(/Pochimail|Bills/);
    await undo(provider, trashed);
    expect(ids(server.folder("Pochimail/Bills-2026"))).toEqual(["msg-1", "msg-2"]);
    await undo(provider, applied);
    expect(server.folder("Pochimail/Bills-2026")).toEqual([]);
    expect(ids(server.folder("INBOX"))).toEqual(all);
  });
});

describe("IMAP unsubscribe", () => {
  it("sends once per sender and has no inverse", async () => {
    // Guards: repeated requests to one sender, or an undo offered for an unsubscribe.
    const sent: string[] = [];
    const { server, deps } = await createImapHarness({
      unsubscribe: async (headers) => {
        sent.push(headers.listUnsubscribe);
        return ok(undefined);
      },
    });
    for (const n of [1, 2]) server.add(makeIncomingMessage(n, { hasListUnsubscribe: true }));
    const provider = await connectImap(deps);
    const [applied] = await apply(provider, command("unsubscribe", [1, 2]));
    expect(sent).toHaveLength(1);
    expect(applied?.inverse).toBe(inverseOf(command("unsubscribe", [1, 2])));
  });
});
