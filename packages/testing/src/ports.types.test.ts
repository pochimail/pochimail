import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { describe, expectTypeOf, it } from "vitest";
import type { Transaction, UnitOfWork } from "./uow-types.ts";

// Compile-time tests: `pnpm typecheck` fails if any @ts-expect-error stops being an error.

describe("port type tests", () => {
  it("a use case cannot ask which provider it has (guards name-based branching)", () => {
    // @ts-expect-error the provider carries no name to branch on
    expectTypeOf<MailProvider>().toHaveProperty("kind");
  });

  it("the outbox is reachable only through a Transaction (guards appending outside a transaction)", () => {
    expectTypeOf<Transaction>().toHaveProperty("outbox");
    // @ts-expect-error UnitOfWork has no outbox of its own
    expectTypeOf<UnitOfWork>().toHaveProperty("outbox");
    type Reads = UnitOfWork["reads"];
    type Mutating =
      | "save"
      | "upsert"
      | "upsertMany"
      | "append"
      | "set"
      | "setCategory"
      | "setTopics"
      | "delete";
    type MutatingOnReads = { [K in keyof Reads]: Extract<keyof Reads[K], Mutating> }[keyof Reads];
    expectTypeOf<MutatingOnReads>().toBeNever();
    type ReadModels = "signalFacts" | "mailboxFacts" | "connections";
    expectTypeOf<Exclude<keyof Reads, ReadModels>>().toEqualTypeOf<
      keyof Transaction["repositories"]
    >();
  });
});
