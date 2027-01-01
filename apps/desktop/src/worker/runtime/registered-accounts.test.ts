import { afterEach, expect, it } from "vitest";
import { closeHarnesses, startRuntimeHarness } from "#test-support/accounts-runtime-harness.ts";

afterEach(closeHarnesses);

// Guards: a stored account no registration serves being listed or read through another provider's adapter.
it("refuses a stored account whose provider nobody registered", async () => {
  const h = await startRuntimeHarness();
  h.fill("owner@example.test", 1);
  const accountId = await h.connect("owner@example.test");
  await h.idle();

  h.sql("UPDATE account SET provider = 'aol' WHERE id = ?", accountId);

  await expect(h.client.call("accounts.list")).rejects.toThrow();
  await expect(h.client.call("accounts.passwordServer", { accountId })).rejects.toThrow();
});
