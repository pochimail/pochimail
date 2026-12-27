import type { Command } from "@pochimail/actions/model/action";
import {
  type AppliedCommand,
  applyEach,
  type MailProviderError,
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
import { categoriesSchema, GRAPH_BASE, headersSchema } from "./api.ts";
import type { BatchItem, GraphBatch } from "./batch.ts";
import type { GraphClient } from "./client.ts";

type Done = AsyncResult<void, MailProviderError>;

// Well-known folder names. Deleting is a move: nothing here sends DELETE (ADR 0012).
type Destination = "inbox" | "archive" | "deleteditems";

const messagePath = (id: MessageId): string => `/me/messages/${encodeURIComponent(id)}`;

export class GraphCommands {
  constructor(
    private readonly client: GraphClient,
    private readonly batch: GraphBatch,
    private readonly unsubscribe?: OneClickSender,
  ) {}

  execute(
    commands: readonly Command[],
    signal: CancelSignal,
  ): AsyncResult<readonly AppliedCommand[], MailProviderError> {
    return applyEach(commands, (command, done) => this.run(command, signal, done));
  }

  private async run(command: Command, signal: CancelSignal, done: MessageId[]): Done {
    const ids = command.messageIds;
    switch (command.kind) {
      case "archive":
        return this.move(ids, "archive", signal, done);
      case "trash":
        return this.move(ids, "deleteditems", signal, done);
      case "unarchive":
      case "untrash":
        return this.move(ids, "inbox", signal, done);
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

  private move(
    ids: readonly MessageId[],
    destinationId: Destination,
    signal: CancelSignal,
    done: MessageId[],
  ): Done {
    const items = ids.map(
      (id): BatchItem => ({
        method: "POST",
        url: `${messagePath(id)}/move`,
        body: { destinationId },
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
