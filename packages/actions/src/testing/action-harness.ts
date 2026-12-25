import { Offline, ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { type Command, inverseOf } from "../model/action.ts";
import {
  type AppliedCommand,
  type MailCommands,
  type MailProviderCapabilities,
  type MailProviderError,
  PartiallyApplied,
} from "../ports/mail-commands.ts";
import type { ActionsUnitOfWork } from "../ports/unit-of-work.ts";
import type { ActionHarness } from "./contract-support.ts";

export const BASE_CAPABILITIES = {
  organization: "labels",
  archive: "remove-inbox-label",
  deltaSync: true,
  pushWakeups: false,
  unsubscribeSend: true,
} as const;

interface MailboxState {
  readonly archived: Set<string>;
  readonly failing: Set<string>;
  partlyAt: string | null;
  failNext: MailProviderError | null;
  mutations: number;
}

function move(state: MailboxState, kind: Command["kind"], ids: readonly string[]): void {
  for (const id of ids) {
    if (kind === "archive" || kind === "trash") state.archived.add(id);
    if (kind === "unarchive" || kind === "untrash") state.archived.delete(id);
  }
}

function applyOne(
  state: MailboxState,
  command: Command,
): Result<AppliedCommand, MailProviderError> {
  const ids = command.messageIds.map(String);
  if (state.partlyAt !== null && ids.includes(state.partlyAt)) {
    const done = command.messageIds.slice(0, ids.indexOf(state.partlyAt));
    move(state, command.kind, done.map(String));
    state.mutations++;
    const part = { ...command, messageIds: done };
    return err(
      new PartiallyApplied(
        new Offline(),
        done.length === 0 ? [] : [{ command: part, inverse: inverseOf(part) }],
      ),
    );
  }
  if (ids.some((id) => state.failing.has(id))) return err(new ProviderFailed("provider is down"));
  move(state, command.kind, ids);
  state.mutations++;
  return ok({ command, inverse: inverseOf(command) });
}

export function createActionHarness(
  capabilities: MailProviderCapabilities,
  uow: ActionsUnitOfWork,
): ActionHarness & { failPartlyAt(id: string | null): void } {
  const state: MailboxState = {
    archived: new Set(),
    failing: new Set(),
    partlyAt: null,
    failNext: null,
    mutations: 0,
  };
  const provider: MailCommands = {
    capabilities,
    async applyCommands(commands) {
      if (state.failNext) {
        const error = state.failNext;
        state.failNext = null;
        return err(error);
      }
      const applied: AppliedCommand[] = [];
      for (const command of commands) {
        const one = applyOne(state, command);
        if (!one.ok) return one;
        applied.push(one.value);
      }
      return ok(applied);
    },
  };
  let n = 0;
  return {
    uow,
    provider,
    clock: { now: () => new Date("2026-11-17T10:00:00.000Z") },
    ids: { next: (prefix) => `${prefix}_${++n}` },
    isArchived: async (id) => state.archived.has(id),
    mutations: () => state.mutations,
    failPartlyAt: (id) => {
      state.partlyAt = id;
    },
    failFor: (ids) => {
      state.failing.clear();
      for (const id of ids) state.failing.add(id);
    },
    failNext: (error) => {
      state.failNext = error;
    },
  };
}
