// Guards: a failed action or scan told to the user for the wrong reason.

import type { ErrorCode } from "@pochimail/kernel/errors";
import { expect, it } from "vitest";
import { createHandlers } from "./handlers.ts";

type Deps = Parameters<typeof createHandlers>[0];

const reasonOf = async (type: "ActionFailed" | "ScanFailed", errorCode: ErrorCode) => {
  const published = new Map<string, (event: unknown) => void>();
  const handlers = createHandlers({
    events: {
      subscribe: (name: string, handler: (event: unknown) => void) => {
        published.set(name, handler);
        return () => {};
      },
    },
    syncs: { onChange: () => () => {} },
  } as unknown as Deps);
  const seen: unknown[] = [];
  handlers.subscriptions["app.events"]?.(undefined, (event) => seen.push(event));
  published.get(type)?.({ payload: { errorCode } });
  return (seen[0] as { reason: string }).reason;
};

it.each<[ErrorCode, string]>([
  ["storage.not_found", "not-found"],
  ["provider.conflict", "conflict"],
  ["operation.cancelled", "cancelled"],
  ["provider.failed", "provider-error"],
  ["storage.failed", "unknown"],
])("says an action that failed with %s as %s", async (code, reason) => {
  expect(await reasonOf("ActionFailed", code)).toBe(reason);
});

it.each<[ErrorCode, string]>([
  ["provider.offline", "offline"],
  ["provider.rate_limited", "rate-limited"],
  ["provider.auth_expired", "auth-expired"],
  ["provider.failed", "provider-failed"],
  ["ai.unavailable", "model-unavailable"],
  ["storage.failed", "unknown"],
])("says a scan that failed with %s as %s", async (code, reason) => {
  expect(await reasonOf("ScanFailed", code)).toBe(reason);
});
