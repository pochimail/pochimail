// Guards: a company's list that skips or repeats mail between calls, shows another sender's or trashed mail, or reads a mailbox without end.
import { createCancelSource } from "@pochimail/kernel/common";
import { type AccountId, MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { type IncomingMessage, incomingMessageSchema } from "../model/message.ts";
import { ListSenderMail } from "./list-sender-mail.ts";

const FIRST = "account-1" as AccountId;
const SECOND = "account-2" as AccountId;

const mail = (id: string, from = "news@shop.example", trashed = false): IncomingMessage =>
  incomingMessageSchema.parse({
    schemaVersion: 1,
    workspaceId: "workspace",
    accountId: FIRST,
    id: unwrap(MessageId(id)),
    threadId: id,
    from,
    to: [],
    subject: id,
    snippet: "",
    receivedAt: "2026-09-04T09:00:00.000Z",
    hasListUnsubscribe: false,
    opened: false,
    trashed,
    topicIds: [],
  });

/** Each account holds its pages in order; a page is named by its number. */
function listOver(mailboxes: Record<string, IncomingMessage[][]>) {
  const reads: string[] = [];
  const list = new ListSenderMail<Error>({
    readerOf: (accountId) => ({
      searchSender: async (_domain, page) => {
        const at = Number(page ?? 0);
        reads.push(`${accountId}:${at}`);
        const pages = mailboxes[accountId] ?? [];
        const next = at + 1 < pages.length ? String(at + 1) : null;
        return ok({ messages: pages[at] ?? [], next });
      },
    }),
  });
  const run = async (cursor?: string) =>
    unwrap(
      await list.execute(
        { accountIds: [FIRST, SECOND], domain: "shop.example", cursor },
        createCancelSource().signal,
      ),
    );
  return { reads, run };
}

const ids = (page: { emails: readonly { messageId: string }[] }) =>
  page.emails.map(({ messageId }) => messageId);

const many = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => mail(`${prefix}${index}`));

describe("ListSenderMail", () => {
  it("stops once it has enough, then resumes across accounts from its cursor", async () => {
    const { reads, run } = listOver({
      [FIRST]: [many("a", 20), [mail("b")]],
      [SECOND]: [[mail("c")]],
    });
    const first = await run();
    expect(ids(first)).toHaveLength(20);
    expect(reads).toEqual(["account-1:0"]);
    const rest = await run(first.nextCursor ?? "");
    expect(ids(rest)).toEqual(["b", "c"]);
    expect(rest.emails.map(({ accountId }) => accountId)).toEqual([FIRST, SECOND]);
    expect(rest.nextCursor).toBeNull();
    expect(reads).toEqual(["account-1:0", "account-1:1", "account-2:0"]);
  });

  it("reads five pages at most in one call", async () => {
    const { reads, run } = listOver({
      [FIRST]: Array.from({ length: 7 }, (_, i) => [mail(`${i}`)]),
    });
    const first = await run();
    expect(reads).toHaveLength(5);
    expect(ids(await run(first.nextCursor ?? ""))).toEqual(["5", "6"]);
  });

  it.each(["not json", '{"account":-1,"page":null}'])(
    "starts over on the cursor %s",
    async (bad) => {
      const { run } = listOver({ [FIRST]: [[mail("a")]] });
      expect(ids(await run(bad))).toEqual(["a"]);
    },
  );

  it("leaves out trashed mail and mail from another domain", async () => {
    const { run } = listOver({
      [FIRST]: [
        [
          mail("kept", "billing@mail.shop.example"),
          mail("trashed", "news@shop.example", true),
          mail("other", "news@shop.example.evil.test"),
        ],
      ],
    });
    expect(ids(await run())).toEqual(["kept"]);
  });
});
