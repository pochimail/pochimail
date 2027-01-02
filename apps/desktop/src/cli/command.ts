import type { RpcClient } from "#shared/ipc/client.ts";

/** A command's result, as `--json` prints it and as a person reads it. */
export type Report = {
  readonly data: unknown;
  readonly text: string;
  /** What was asked was only partly done. */
  readonly failed?: boolean;
};

/** The person at the terminal. */
export type Person = {
  /** The typed line, unseen for a secret; undefined when nobody can answer. */
  readonly ask: (question: string, options?: { hidden: boolean }) => Promise<string | undefined>;
  /** What is said while a command runs; never part of its result. */
  readonly say: (text: string) => void;
  /** Runs `stop` on Ctrl-C until the returned function is called. */
  readonly onInterrupt: (stop: () => void) => () => void;
};

/** The options a command may take. */
export type Flags = {
  readonly account?: string | undefined;
  readonly all: boolean;
  readonly includeProtected?: boolean;
  /** One line of a command that goes on printing. */
  readonly emit?: (data: unknown, text: string) => void;
};

export type Command = {
  /** What follows the name, as the help shows it: `<needed>` or `[optional]`. */
  readonly params?: string;
  readonly summary: string;
  readonly options?: readonly ("account" | "all" | "include-protected")[];
  readonly run: (
    client: RpcClient,
    args: readonly string[],
    person: Person,
    flags: Flags,
  ) => Promise<Report>;
};

export const EXIT = { failed: 1, usage: 2, unreachable: 3, "not-confirmed": 4 } as const;

/** Ends a command with a sentence for the person. */
export class Stop extends Error {
  constructor(
    readonly code: keyof typeof EXIT,
    message: string,
  ) {
    super(message);
  }
}

const NOT_CONFIRMED = "Not confirmed. Nothing was changed.";

export const answer = async (
  person: Person,
  question: string,
  options?: { hidden: boolean },
): Promise<string> => {
  const typed = await person.ask(question, options);
  if (typed === undefined) throw new Stop("not-confirmed", `Nobody to answer. ${NOT_CONFIRMED}`);
  return options?.hidden ? typed : typed.trim();
};

export const yes = async (person: Person, question: string): Promise<boolean> =>
  /^y(es)?$/i.test(await answer(person, `${question} [y/N] `));

export const confirm = async (person: Person, question: string): Promise<void> => {
  if (!(await yes(person, question))) throw new Stop("not-confirmed", NOT_CONFIRMED);
};

/** For what cannot be undone: the person types it out. */
export const confirmTyped = async (
  person: Person,
  question: string,
  expected: string,
): Promise<void> => {
  if ((await answer(person, `${question}\nType ${expected} to confirm: `)) !== expected)
    throw new Stop("not-confirmed", NOT_CONFIRMED);
};
