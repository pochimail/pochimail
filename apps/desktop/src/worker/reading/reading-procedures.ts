import type { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import { MarkAccountNeedsReauth } from "@pochimail/accounts/use-cases/mark-account-needs-reauth";
import type { Clock } from "@pochimail/kernel/clock";
import { createCancelSource } from "@pochimail/kernel/common";
import {
  AuthExpired,
  type DomainError,
  InvalidStateError,
  NotFound,
} from "@pochimail/kernel/errors";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import { sinceOfDepth } from "@pochimail/mailbox/policies/read-depth";
import {
  type CountedMail,
  CountMail,
  type MailCount,
} from "@pochimail/mailbox/use-cases/count-mail";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import type { SyncRunner } from "@pochimail/workflows/use-cases/sync-runner";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { ReadEta } from "./read-eta.ts";
import { readPosition, saveChoice } from "./read-position.ts";

/** How long a question waits for the provider before saying it is still counting. */
const ANSWER_MS = 500;

type CountAnswer = OutputOf<"reading.count">;

export function createReadingProcedures(deps: {
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly timer: Timer;
  readonly listAccounts: ListAccounts;
  readonly historyOf: (accountId: AccountId) => Promise<CountedMail<DomainError>>;
  readonly scans: ScanRunner;
  readonly syncs: SyncRunner;
  readonly startScan: Handlers["procedures"]["scan.start"];
  readonly flush: () => Promise<void>;
}): Pick<
  Handlers["procedures"],
  "reading.accounts" | "reading.count" | "reading.start" | "scan.start"
> {
  const { clock, scans, syncs } = deps;
  const counting = new CountMail<DomainError>({ clock });
  const running = new Map<AccountId, Promise<CountAnswer>>();
  const answered = new Map<AccountId, CountAnswer>();
  const eta = new ReadEta();

  const idOf = (input: string): AccountId => {
    const parsed = AccountId(input);
    if (!parsed.ok) throw new NotFound("Account");
    return parsed.value;
  };

  const unanswered = (status: "counting" | "unavailable"): CountAnswer => ({
    status,
    read: null,
    depths: counting.dates().map((since) => ({ since, count: null, minutes: null })),
  });

  const answerOf = ({ read, depths, done }: MailCount): CountAnswer => ({
    status: done ? "counted" : "counting",
    read,
    depths: depths.map(({ since, count, minutes }) => ({ since, count, minutes })),
  });

  const count = async (accountId: AccountId): Promise<CountAnswer> => {
    const { cursor } = await readPosition(deps, accountId);
    const mail = await deps.historyOf(accountId);
    const counted = await counting.execute(
      { accountId, cursor, mail },
      createCancelSource().signal,
    );
    if (counted.ok) return answerOf(counted.value);
    if (counted.error instanceof AuthExpired) await askToSignIn(accountId);
    return unanswered("unavailable");
  };

  /** An account that waits is never synced, so a lost sign-in shows here. */
  const askToSignIn = async (accountId: AccountId): Promise<void> => {
    await new MarkAccountNeedsReauth(deps).execute(
      { workspaceId: deps.workspaceId, accountId },
      createCancelSource().signal,
    );
    await deps.flush();
  };

  /** One question to the provider at a time, however often the screen asks. */
  const ask = (accountId: AccountId): Promise<CountAnswer> => {
    const going = running.get(accountId);
    if (going) return going;
    const asked = count(accountId)
      .catch(() => unanswered("unavailable"))
      .then((answer) => {
        answered.set(accountId, answer);
        return answer;
      })
      .finally(() => running.delete(accountId));
    running.set(accountId, asked);
    return asked;
  };

  return {
    // Asked to read with no date named: that is a choice of all of it.
    "scan.start": async (input) => {
      const accountId = idOf(input.accountId);
      if ((await readPosition(deps, accountId)).state === "waiting") {
        const history = await deps.historyOf(accountId);
        await saveChoice(deps, accountId, history.readingFrom(null, null));
      }
      const started = await deps.startScan?.(input);
      if (started === undefined) throw new Error("scan.start is not served");
      return started;
    },
    "reading.accounts": async () => {
      const listed = await deps.listAccounts.execute(deps.workspaceId);
      if (!listed.ok) throw listed.error;
      const jobs = scans.live();
      return Promise.all(
        listed.value.map(async ({ id }) => {
          const { state, cursor } = await readPosition(deps, id);
          const since = cursor === null ? null : (await deps.historyOf(id)).sinceOf(cursor);
          const job = jobs.find((each) => each.accountId === id);
          const minutesLeft = eta.minutesLeft(id, job, clock.now().getTime());
          return { accountId: id, state, since, minutesLeft };
        }),
      );
    },
    "reading.count": async ({ accountId: input }) => {
      const accountId = idOf(input);
      let cancel = () => {};
      const slow = new Promise<CountAnswer>((resolve) => {
        const last = () => resolve(answered.get(accountId) ?? unanswered("counting"));
        cancel = deps.timer.set(last, ANSWER_MS);
      });
      const answer = await Promise.race([ask(accountId), slow]);
      cancel();
      return answer;
    },
    "reading.start": async ({ accountId: input, depth }) => {
      const accountId = idOf(input);
      const history = await deps.historyOf(accountId);
      const since = sinceOfDepth(depth, clock.now());
      const expected =
        answered.get(accountId)?.depths.find((each) => each.since === since)?.count ?? null;
      await syncs.between(accountId, async () => {
        if (scans.busy(accountId)) throw new InvalidStateError("The mailbox is being read");
        const { cursor } = await readPosition(deps, accountId);
        await saveChoice(deps, accountId, history.readingFrom(cursor, since));
        const started = await scans.start(accountId);
        if (!started.ok) throw started.error;
        eta.expect(accountId, started.value.jobId, expected);
      });
      answered.delete(accountId);
      return undefined;
    },
  };
}
