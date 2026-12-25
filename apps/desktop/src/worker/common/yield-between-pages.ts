import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { yieldToEventLoop } from "./yield-to-event-loop.ts";

export const yieldBetweenPages = (uow: WorkflowUnitOfWork): WorkflowUnitOfWork => {
  const facts = uow.reads.mailboxFacts;
  return {
    ...uow,
    reads: {
      ...uow.reads,
      mailboxFacts: {
        ...facts,
        query: async (...args) => {
          await yieldToEventLoop();
          return facts.query(...args);
        },
      },
    },
  };
};
