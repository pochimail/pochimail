import type {
  WorkflowTransaction,
  WorkflowUnitOfWork,
} from "@pochimail/workflows/ports/unit-of-work";

export type Transaction = WorkflowTransaction;
export type UnitOfWork = WorkflowUnitOfWork;
export type ReadRepositories = UnitOfWork["reads"];
export type WriteRepositories = Transaction["repositories"];
