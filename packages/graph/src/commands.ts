import { type Command, inverseOf } from "@pochimail/actions/model/action";
import {
  type AppliedCommand,
  applyEach,
  inverseWithOrigins,
  type MailProviderError,
  originsOf,
} from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import {
  type OneClickHeaders,
  type OneClickSender,
  unsubscribeEach,
} from "@pochimail/net/egress/one-click-unsubscribe";
import { categoriesSchema, GRAPH_BASE, headersSchema, parentSchema } from "./api.ts";
import type { BatchItem, GraphBatch } from "./batch.ts";
import type { GraphClient } from "./client.ts";
import { wellKnownId } from "./folders.ts";

type Done = AsyncResult<void, MailProviderError>;

// Well-known folder names. Deleting is a move: nothing here sends DELETE (ADR 0012).
type Destination = "archive" | "deleteditems";
// Where undo puts mail whose origin was not recorded.
const INBOX = "inbox";

const messagePath = (id: MessageId): string => `/me/messages/${encodeURIComponent(id)}`;

export class GraphCommands {
  /** Where moved mail came from, kept in memory for a replay whose reply was lost. */
  private readonly origins = new Map<MessageId, string>();

  constructor(
    private readonly client: GraphClient,
    private readonly batch: GraphBatch,
    private readonly unsubscribe?: OneClickSender,
  ) {}

  execute(
    commands: readonly Command[],
    signal: CancelSignal,
  ): AsyncResult<readonly AppliedCommand[], MailProviderError> {
    return applyEach(
      commands,
      (command, done) => this.run(command, signal, done),
      (done) => this.invert(done),
    );
  }

  private invert(done: Command): Command | null {
    if (done.kind !== "archive" && done.kind !== "trash") return inverseOf(done);
    return inverseWithOrigins(done, (id) => {
      const from = this.origins.get(id);
      return from === INBOX ? undefined : from;
    });
  }

  private async run(command: Command, signal: CancelSignal, done: MessageId[]): Done {
    const ids = command.messageIds;
    switch (command.kind) {
      case "archive":
        return this.file(ids, "archive", signal, done);
      case "trash":
        return this.file(ids, "deleteditems", signal, done);
      case "unarchive":
      case "untrash": {
        const origins = originsOf(command.label);
        const moved = await this.move(ids, (id) => origins.get(id) ?? INBOX, signal, done);
        // Mail put back needs no remembered origin.
        for (const id of done) this.origins.delete(id);
        return moved;
      }
      case "apply-label":
        return this.categorize(command, true, signal, done);
      case "remove-label":
        return this.categorize(command, false, signal, done);
      case "unsubscribe":
        return unsubscribeEach(
          ids,
          (id) => this.unsubscribeHeaders(id, signal),
          this.unsubscribe,
          done,
        );
      default:
        done.push(...ids);
        return ok(undefined);
    }
  }

  /** Moves mail away, first noting the folder each message is in. */
  private async file(
    ids: readonly MessageId[],
    destination: Destination,
    signal: CancelSignal,
    done: MessageId[],
  ): Done {
    const read = await this.batch.send(
      ids.map((id) => ({ method: "GET", url: `${messagePath(id)}?$select=parentFolderId` })),
      signal,
    );
    const movable = await this.noteOrigins(ids, read.replies, destination, signal);
    if (!movable.ok) return movable;
    const moved = await this.move(movable.value, () => destination, signal, done);
    if (!moved.ok) return moved;
    if (read.error !== null) return err(read.error);
    // Mail left unread failed above, so anything else held back was already in Trash.
    return movable.value.length === ids.length
      ? ok(undefined)
      : err(new ProviderFailed("A message is already in Trash, from an unknown folder"));
  }

  /** The messages that may move, each with its origin remembered; Trash is never guessed. */
  private async noteOrigins(
    ids: readonly MessageId[],
    replies: readonly ({ readonly body: unknown } | null)[],
    destination: Destination,
    signal: CancelSignal,
  ): AsyncResult<MessageId[], MailProviderError> {
    const there = await wellKnownId(this.client, destination, signal);
    if (!there.ok) return there;
    const inbox = await wellKnownId(this.client, INBOX, signal);
    if (!inbox.ok) return inbox;
    const movable: MessageId[] = [];
    for (const [index, id] of ids.entries()) {
      const reply = replies[index];
      if (!reply) continue;
      const parsed = parentSchema.safeParse(reply.body);
      if (!parsed.success) return err(new ProviderFailed("Unexpected Graph message"));
      const parent = parsed.data.parentFolderId;
      if (parent !== there.value) this.origins.set(id, parent === inbox.value ? INBOX : parent);
      // Already there: only a replay still knows where it came from.
      else if (destination === "deleteditems" && !this.origins.has(id)) continue;
      movable.push(id);
    }
    return ok(movable);
  }

  private move(
    ids: readonly MessageId[],
    destinationOf: (id: MessageId) => string,
    signal: CancelSignal,
    done: MessageId[],
  ): Done {
    const items = ids.map(
      (id): BatchItem => ({
        method: "POST",
        url: `${messagePath(id)}/move`,
        body: { destinationId: destinationOf(id) },
      }),
    );
    return this.change(ids, items, signal, done);
  }

  /** Only messages whose categories change are written and reported, so undo keeps the others. */
  private async categorize(
    command: Command,
    add: boolean,
    signal: CancelSignal,
    done: MessageId[],
  ): Done {
    const label = command.label;
    if (label === undefined) return err(new ProviderFailed("A label command needs a label"));
    const read = await this.batch.send(
      command.messageIds.map((id) => ({
        method: "GET",
        url: `${messagePath(id)}?$select=categories`,
      })),
      signal,
    );
    if (read.error !== null) return err(read.error);
    const ids: MessageId[] = [];
    const items: BatchItem[] = [];
    for (const [index, id] of command.messageIds.entries()) {
      const parsed = categoriesSchema.safeParse(read.replies[index]?.body);
      if (!parsed.success) return err(new ProviderFailed("Unexpected Graph categories"));
      const { categories } = parsed.data;
      if (categories.includes(label) === add) continue;
      ids.push(id);
      items.push({
        method: "PATCH",
        url: messagePath(id),
        body: {
          categories: add ? [...categories, label] : categories.filter((c) => c !== label),
        },
      });
    }
    return this.change(ids, items, signal, done);
  }

  private async change(
    ids: readonly MessageId[],
    items: readonly BatchItem[],
    signal: CancelSignal,
    done: MessageId[],
  ): Done {
    const { replies, error } = await this.batch.send(items, signal);
    done.push(...ids.filter((_, index) => replies[index] !== null));
    return error === null ? ok(undefined) : err(error);
  }

  private async unsubscribeHeaders(
    id: MessageId,
    signal: CancelSignal,
  ): AsyncResult<OneClickHeaders | null, MailProviderError> {
    const reply = await this.client.get({
      url: `${GRAPH_BASE}/messages/${encodeURIComponent(id)}?$select=internetMessageHeaders`,
      signal,
    });
    if (!reply.ok) return reply;
    if (reply.value.status === 404) return ok(null);
    const parsed = headersSchema.safeParse(reply.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Graph message"));
    const header = (name: string) =>
      parsed.data.internetMessageHeaders.find((h) => h.name.toLowerCase() === name)?.value;
    const target = header("list-unsubscribe");
    if (target === undefined) return ok(null);
    return ok({ listUnsubscribe: target, listUnsubscribePost: header("list-unsubscribe-post") });
  }
}
