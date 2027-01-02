import { useSyncExternalStore } from "react";

// The accounts whose question the user closed, until they ask to read again or the app restarts.
let closed: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

const publish = (next: ReadonlySet<string>) => {
  closed = next;
  for (const listener of listeners) listener();
};

export const closeQuestion = (accountId: string): void => publish(new Set([...closed, accountId]));

export const askAgain = (accountIds: readonly string[]): void =>
  publish(new Set([...closed].filter((id) => !accountIds.includes(id))));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useClosedQuestions = (): ReadonlySet<string> =>
  useSyncExternalStore(subscribe, () => closed);
