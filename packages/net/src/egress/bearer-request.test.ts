// Guards: a request repeated more than once, a signed-out account not said so, or a failure given the wrong kind.

import { createCancelSource } from "@pochimail/kernel/common";
import {
  AuthExpired,
  Cancelled,
  Offline,
  ProviderFailed,
  RateLimited,
  StorageError,
} from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { createBearerSender } from "@pochimail/net/egress/bearer-request";
import { BlockedHostError, RequestFailedError } from "@pochimail/net/egress/http-client";
import { describe, expect, it, vi } from "vitest";

type Deps = Parameters<typeof createBearerSender>[0];

const reply = (status: number) => ok({ status, ok: status < 300, body: "" });
const token = (value: string) => ok({ token: value, expiresAt: "", scopes: [] });

const setup = (answers: unknown[], failure?: unknown) => {
  const request = vi.fn(async (_sent: unknown) => answers.shift());
  const send = createBearerSender({
    account: { id: "a1" as AccountId },
    blockedMessage: "Host is not allowed",
    http: { request },
    tokens: {
      token: async () => (failure === undefined ? token("old") : err(failure)),
      refresh: async () => token("new"),
    },
  } as unknown as Deps);
  const run = (signal = createCancelSource().signal) =>
    send({ url: "https://mail.example/x", headers: { prefer: "p" }, signal }, ({ status }) =>
      ok({ status }),
    );
  const sent = () => request.mock.calls.map(([call]) => (call as { headers: unknown }).headers);
  return { run, sent };
};

describe("bearer request", () => {
  it("sends the token beside the caller's headers, and does not repeat another status", async () => {
    const { run, sent } = setup([reply(500)]);
    expect(await run()).toEqual(ok({ status: 500 }));
    expect(sent()).toEqual([{ authorization: "Bearer old", prefer: "p" }]);
  });

  it("repeats a 401 once with a fresh token", async () => {
    const { run, sent } = setup([reply(401), reply(200)]);
    expect(await run()).toEqual(ok({ status: 200 }));
    expect(sent().at(-1)).toEqual({ authorization: "Bearer new", prefer: "p" });
  });

  it("says the sign-in expired after a second 401", async () => {
    const { run, sent } = setup([reply(401), reply(401)]);
    expect(await run()).toEqual(err(new AuthExpired()));
    expect(sent()).toHaveLength(2);
  });

  it.each([
    [new RateLimited(), new RateLimited()],
    [{ kind: "cancelled" }, new Cancelled()],
    [new BlockedHostError("mail.example"), new ProviderFailed("Host is not allowed")],
    [
      new RequestFailedError(
        "no",
        Object.assign(new Error(), { code: "ENOTFOUND", syscall: "getaddrinfo" }),
      ),
      new Offline(true),
    ],
    [{ kind: "timeout" }, new Offline()],
  ])("gives a transport failure its kind (%s)", async (failure, expected) => {
    const { run } = setup([err(failure)]);
    expect(await run()).toEqual(err(expected));
  });

  it.each([
    [new Offline(), new Offline(true)],
    [new AuthExpired(), new AuthExpired()],
    [new StorageError(), new ProviderFailed("Could not get an access token")],
  ])("sends nothing without a token (%s)", async (failure, expected) => {
    const { run, sent } = setup([], failure);
    expect(await run()).toEqual(err(expected));
    expect(sent()).toEqual([]);
  });

  it("sends nothing when already cancelled", async () => {
    const { run, sent } = setup([]);
    const source = createCancelSource();
    source.abort();
    expect(await run(source.signal)).toEqual(err(new Cancelled()));
    expect(sent()).toEqual([]);
  });
});
