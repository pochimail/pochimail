import type { Account } from "@pochimail/accounts/model/account";
import type { DomainError } from "@pochimail/kernel/errors";
import { ok } from "@pochimail/kernel/result";
import { furthestBack, isWithin } from "@pochimail/mailbox/policies/read-depth";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { ReadSince } from "@pochimail/mailbox/ports/mail-history";
import type { CountedMail } from "@pochimail/mailbox/use-cases/count-mail";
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
  readonly history: CountedMail<DomainError>;
}

/** A demo position that only says a date was chosen: the read starts at the top. */
const CHOSEN = "demo-chosen";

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
    const stored = readMailbox(mbox, ids);
    let since: ReadSince = null;
    const provider: MailProvider = {
      ...plain,
      sync: async (cursor, signal) => {
        if (delay !== undefined)
          await new Promise<void>((resolve) => options.timer.set(resolve, delay));
        const chosen = cursor?.scope === CHOSEN;
        const batch = await plain.sync(chosen ? null : cursor, signal);
        if (!batch.ok) return batch;
        const messages = batch.value.messages.filter((m) => isWithin(m.receivedAt, since));
        const restarted = chosen ? false : batch.value.restarted;
        return ok({ ...batch.value, messages, restarted });
      },
    };
    const history: CountedMail<DomainError> = {
      sinceOf: () => since,
      readingFrom: (cursor, asked) => {
        since = cursor === null ? asked : furthestBack(since, asked);
        return { scope: CHOSEN, token: "" };
      },
      countSince: async (dates) =>
        ok({
          depths: dates.map((date) => ({
            found: stored.filter(({ message }) => isWithin(message.receivedAt, date)).length,
            final: true,
          })),
          perMinute: null,
          next: null,
        }),
      // Timing reads the newest page, whatever was chosen.
      sync: plain.sync,
    };
    const reader = createFakeDisplayFieldsReader([
      ...stored.map(({ message: { id, from } }) => ({
        id,
        sender: hostOf(from),
        domain: hostOf(from),
        accountMail: false,
      })),
      ...options.extraFields,
    ]);
    return { provider, reader, history };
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
