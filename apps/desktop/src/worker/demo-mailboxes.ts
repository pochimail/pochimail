import type { Account } from "@pochimail/accounts/model/account";
import type { DomainError } from "@pochimail/kernel/errors";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { createFakeDisplayFieldsReader } from "@pochimail/testing/fake-display-fields-reader";
import { createFixtureMailProvider } from "@pochimail/testing/fixture-mailbox/fixture-mail-provider";
import { type FixtureAccount, generateMailbox } from "@pochimail/testing/fixture-mailbox/generator";
import { readMailbox } from "@pochimail/testing/fixture-mailbox/mailbox-reader";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { DEMO_SEED } from "#shared/demo.ts";

type DisplayFields = NonNullable<Parameters<typeof createFakeDisplayFieldsReader>[0]>[number];

export interface DemoMailbox {
  readonly provider: MailProvider;
  readonly reader: DisplayFieldsReader<DomainError>;
}

const hostOf = (from: string) => from.split("@").at(-1) ?? "";

/** A small mailbox of its own for an account the fixture does not hold; `n` keeps its ids apart. */
function madeUpMbox(account: Account, n: number): string {
  const generated = generateMailbox({ seed: DEMO_SEED + n, scale: "small" });
  // A password account has no fixture of its own kind, so it borrows the first one.
  const source =
    generated.accounts.find((each) => each.provider === account.provider) ?? generated.accounts[0];
  if (source === undefined) throw new Error("no fixture mailbox to copy");
  return source.mbox
    .replaceAll(source.address, account.address)
    .replaceAll("@fixture.example", `@fixture-${n}.example`)
    .replaceAll("thr-", `thr${n}-`);
}

/** The mailbox behind each demo account: the fixture's own, or one made when first asked for. */
export function createDemoMailboxes(options: {
  readonly workspaceId: string;
  readonly fixtures: readonly FixtureAccount[];
  readonly extraFields: readonly DisplayFields[];
  readonly timer: Timer;
  readonly pageSize?: number | undefined;
  readonly pageDelayMs?: number | undefined;
}): (account: Account) => DemoMailbox {
  const build = (accountId: string, mbox: string): DemoMailbox => {
    const ids = { accountId, workspaceId: options.workspaceId };
    const plain = createFixtureMailProvider({
      mbox,
      ...ids,
      pageSize: options.pageSize ?? 100,
    });
    const delay = options.pageDelayMs;
    const provider: MailProvider =
      delay === undefined
        ? plain
        : {
            ...plain,
            sync: async (cursor, signal) => {
              await new Promise<void>((resolve) => options.timer.set(resolve, delay));
              return plain.sync(cursor, signal);
            },
          };
    const reader = createFakeDisplayFieldsReader([
      ...readMailbox(mbox, ids).map(({ message: { id, from } }) => ({
        id,
        sender: hostOf(from),
        domain: hostOf(from),
        accountMail: false,
      })),
      ...options.extraFields,
    ]);
    return { provider, reader };
  };
  const boxes = new Map(options.fixtures.map((each) => [each.id, build(each.id, each.mbox)]));
  let made = 0;
  return (account) => {
    const known = boxes.get(account.id);
    if (known !== undefined) return known;
    made += 1;
    const box = build(account.id, madeUpMbox(account, made));
    boxes.set(account.id, box);
    return box;
  };
}
