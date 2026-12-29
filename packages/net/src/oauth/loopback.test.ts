import { request as httpRequest } from "node:http";
import { expect, it } from "vitest";
import { type InvalidCallback, SignInCancelled } from "./errors.ts";
import { openLoopbackReceiver } from "./loopback.ts";

const live = () => new AbortController().signal;

const open = async () => {
  const receiver = await openLoopbackReceiver();
  if (!receiver.ok) throw new Error("could not open the loopback listener");
  return receiver.value;
};

const isRefused = async (url: string): Promise<boolean> => {
  try {
    await fetch(url, { signal: AbortSignal.timeout(1000) });
    return false;
  } catch {
    return true;
  }
};

// Guards: a code injected by another app, or a wrong-state request that ends the person's sign-in.
it("refuses a callback whose state does not match and still takes the real one", async () => {
  const receiver = await open();
  const waiting = receiver.waitForCode({ state: "expected", signal: live(), timeoutMs: 5000 });
  const stolen = await fetch(`${receiver.redirectUri}?state=stolen&code=code_1`);
  expect(stolen.status).toBe(400);
  const real = await fetch(`${receiver.redirectUri}?state=expected&code=code_2`);
  expect(real.status).toBe(200);

  expect(await waiting).toEqual({ ok: true, value: "code_2" });
  await receiver.close();
});

it("refuses a second callback and closes the listener after the first (guards a replayed redirect)", async () => {
  const receiver = await open();
  const waiting = receiver.waitForCode({ state: "s", signal: live(), timeoutMs: 5000 });
  const first = await fetch(`${receiver.redirectUri}?state=s&code=code_1`);
  expect(first.status).toBe(200);
  const result = await waiting;
  expect(result.ok).toBe(true);
  if (result.ok) expect(result.value).toBe("code_1");

  expect(await isRefused(`${receiver.redirectUri}?state=s&code=code_2`)).toBe(true);
  await receiver.close();
});

it("cancel returns SignInCancelled and frees the port (guards a listener left open after cancel)", async () => {
  const receiver = await open();
  const controller = new AbortController();
  const waiting = receiver.waitForCode({ state: "s", signal: controller.signal, timeoutMs: 5000 });
  controller.abort();
  const result = await waiting;
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error).toBeInstanceOf(SignInCancelled);
  expect(await isRefused(receiver.redirectUri)).toBe(true);
  await receiver.close();
});

it("an unanswered callback times out after the configured window and frees the port (guards a hung sign-in)", async () => {
  const receiver = await open();
  const started = Date.now();
  const result = await receiver.waitForCode({ state: "s", signal: live(), timeoutMs: 25 });
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error).toBeInstanceOf(SignInCancelled);
  expect(Date.now() - started).toBeLessThan(2000);
  expect(await isRefused(receiver.redirectUri)).toBe(true);
  await receiver.close();
});

it("a request for another path does not use up the one callback (guards a favicon request killing sign-in)", async () => {
  const receiver = await open();
  const waiting = receiver.waitForCode({ state: "s", signal: live(), timeoutMs: 5000 });
  const favicon = await fetch(new URL("/favicon.ico", receiver.redirectUri));
  expect(favicon.status).toBe(404);
  const callback = await fetch(`${receiver.redirectUri}?state=s&code=code_1`);
  expect(callback.status).toBe(200);
  const result = await waiting;
  expect(result.ok).toBe(true);
  await receiver.close();
});

it("a browser that answers before the flow starts waiting is not lost (guards a fast redirect)", async () => {
  const receiver = await open();
  const early = fetch(`${receiver.redirectUri}?state=s&code=code_early`);
  const result = await receiver.waitForCode({ state: "s", signal: live(), timeoutMs: 5000 });
  expect(result.ok).toBe(true);
  if (result.ok) expect(result.value).toBe("code_early");
  await early;
  await receiver.close();
});

it("a provider refusal that is not a user cancel is rejected, not treated as success (guards consent errors)", async () => {
  const receiver = await open();
  const waiting = receiver.waitForCode({ state: "s", signal: live(), timeoutMs: 5000 });
  const response = await fetch(`${receiver.redirectUri}?state=s&error=server_error`);
  expect(response.status).toBe(400);
  const result = await waiting;
  expect(result.ok).toBe(false);
  if (!result.ok) expect((result.error as InvalidCallback).reason).toBe("provider-error");
  await receiver.close();
});

it("keeps only the error code and AADSTS number of a refusal (guards a log line naming the person)", async () => {
  const receiver = await open();
  const waiting = receiver.waitForCode({ state: "s", signal: live(), timeoutMs: 5000 });
  const description = encodeURIComponent("AADSTS50020: User person@example.test does not exist");
  await fetch(
    `${receiver.redirectUri}?state=s&error=invalid_request&error_description=${description}`,
  );
  const result = await waiting;
  expect(!result.ok && (result.error as InvalidCallback).providerCode).toBe(
    "invalid_request AADSTS50020",
  );
  await receiver.close();
});

it("access_denied is a cancel, a missing code is invalid, and an already-aborted signal cancels at once (guards a consent screen answered with nothing)", async () => {
  const denied = await open();
  const waitingDenied = denied.waitForCode({ state: "s", signal: live(), timeoutMs: 5000 });
  const deniedReply = await fetch(`${denied.redirectUri}?state=s&error=access_denied`);
  expect(deniedReply.status).toBe(200);
  const cancelled = await waitingDenied;
  expect(!cancelled.ok && cancelled.error).toBeInstanceOf(SignInCancelled);

  const empty = await open();
  const waitingEmpty = empty.waitForCode({ state: "s", signal: live(), timeoutMs: 5000 });
  expect((await fetch(`${empty.redirectUri}?state=s&code=`)).status).toBe(400);
  const missing = await waitingEmpty;
  expect(!missing.ok && (missing.error as InvalidCallback).reason).toBe("missing-code");

  const aborted = new AbortController();
  aborted.abort();
  const already = await open();
  const result = await already.waitForCode({ state: "s", signal: aborted.signal, timeoutMs: 5000 });
  expect(!result.ok && result.error).toBeInstanceOf(SignInCancelled);
});

it("a replayed callback while waiting is refused with 409 and cannot change the result (guards a second redirect winning)", async () => {
  const receiver = await open();
  const waiting = receiver.waitForCode({ state: "s", signal: live(), timeoutMs: 5000 });
  const [first, second] = await Promise.all([
    fetch(`${receiver.redirectUri}?state=s&error=server_error`),
    fetch(`${receiver.redirectUri}?state=s&code=b`).catch(() => undefined),
  ]);
  expect(first.status).toBe(400);
  expect([409, undefined]).toContain(second?.status);
  const result = await waiting;
  expect(result.ok).toBe(false);
});

it("answers 429 to a flood before the flow waits, and close is safe twice (guards an unbounded queue or a double close)", async () => {
  const receiver = await open();
  const statuses = await Promise.all(
    Array.from({ length: 12 }, () =>
      fetch(`${receiver.redirectUri}?state=s&code=x`, { signal: AbortSignal.timeout(500) }).then(
        (r) => r.status,
        () => "waiting",
      ),
    ),
  );
  expect(statuses.filter((s) => s === 429).length).toBeGreaterThan(0);
  await receiver.close();
  await receiver.close();
});

// Guards: a malformed request URL crashing the loopback OAuth server during sign-in.
it("answers 400 to a malformed request target and keeps serving the real callback", async () => {
  const receiver = await open();
  const port = Number(new URL(receiver.redirectUri).port);
  const waiting = receiver.waitForCode({ state: "s", signal: live(), timeoutMs: 5000 });
  const badStatus = await new Promise<number | undefined>((resolve, reject) => {
    const req = httpRequest({ hostname: "127.0.0.1", port, path: "http://[invalid" }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on("error", reject);
    req.end();
  });
  expect(badStatus).toBe(400);
  const real = await fetch(`${receiver.redirectUri}?state=s&code=code_ok`);
  expect(real.status).toBe(200);
  expect(await waiting).toEqual({ ok: true, value: "code_ok" });
  await receiver.close();
});
