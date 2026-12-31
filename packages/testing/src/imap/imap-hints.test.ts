// Guards: every move or read rereading whole folders, or a stale UID moving another message.
import type { Command } from "@pochimail/actions/model/action";
import { imapId } from "@pochimail/imap/mapping";
import type { ImapProvider } from "@pochimail/imap/provider";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { makeIncomingMessage } from "../fixtures.ts";
import { connectImap, createImapHarness, live } from "./imap-harness.ts";

const id = (n: number) => imapId(`<msg-${n}>`) as MessageId;
const command = (kind: Command["kind"], label?: string): Command => ({
  kind,
  messageIds: [id(2)],
  ...(label === undefined ? {} : { label }),
});

async function filled() {
  const harness = await createImapHarness();
  for (const n of [1, 2, 3]) harness.server.add(makeIncomingMessage(n));
  return { ...harness, provider: await connectImap(harness.deps) };
}

const sync = async (provider: ImapProvider) => unwrap(await provider.sync(null, live()));
const apply = async (provider: ImapProvider, ...commands: Command[]) =>
  unwrap(await provider.applyCommands(commands, live()));
/** A scan reads by position, a hint by UID. */
const scans = (commands: readonly string[]) => commands.filter((c) => c.startsWith("FETCH"));
const held = (folder: { id: string }[] | undefined) => folder?.map((m) => m.id).sort();

describe("IMAP UID hints", () => {
  it("reads, tags, moves and undoes synced mail without reading through a folder", async () => {
    const { server, provider } = await filled();
    await sync(provider);
    unwrap(await provider.fetchBody(id(2), live()));
    await apply(provider, command("apply-label", "Later"));
    const applied = await apply(provider, command("archive"));
    await apply(provider, ...applied.flatMap((a) => (a.inverse ? [a.inverse] : [])));
    await apply(provider, command("trash"));
    expect(held(server.folder("Trash"))).toEqual(["msg-2"]);
    expect(scans(server.commands)).toEqual([]);
  });

  it("reads through a folder once when nothing is known yet", async () => {
    const { server, provider } = await filled();
    unwrap(await provider.fetchBody(id(2), live()));
    unwrap(await provider.fetchBody(id(1), live()));
    expect(scans(server.commands)).toHaveLength(1);
  });

  it("does not move the message now holding a remembered UID", async () => {
    const { server, provider } = await filled();
    await sync(provider);
    server.renumber(2);
    await apply(provider, command("archive"));
    expect(held(server.folder("Archive"))).toEqual(["msg-2"]);
    expect(held(server.folder("INBOX"))).toEqual(["msg-1", "msg-3"]);
  });
});
