// Guards: an Outlook account that cannot sign in, be read, cleaned up or undone in the app, or a build without a
// Microsoft client id that offers Outlook anyway; or an admin refusal that reads as the person cancelling.

import { createFakeGraphServer } from "@pochimail/testing/fake-graph-server";
import { afterEach, describe, expect, it } from "vitest";
import {
  closeHarnesses,
  eventually,
  startRuntimeHarness,
} from "#test-support/accounts-runtime-harness.ts";

afterEach(closeHarnesses);

const mailbox = () => {
  const server = createFakeGraphServer();
  for (let n = 1; n <= 3; n += 1) {
    server.add({
      id: `m${n}`,
      threadId: `t${n}`,
      receivedAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
      from: "news@shop.example.test",
      to: ["owner@example.com"],
      subject: "",
      snippet: "",
      hasListUnsubscribe: true,
      opened: false,
    });
  }
  return server;
};

describe("Outlook in the app", () => {
  it("signs in, reads the mailbox, then archives, deletes and undoes", async () => {
    const outlook = mailbox();
    const harness = await startRuntimeHarness({ outlook });
    const { client } = harness;
    expect(await client.call("accounts.providers")).toEqual({
      available: ["gmail", "graph", "yahoo", "icloud", "imap"],
    });

    harness.oauth.signInAs("owner@example.com");
    const connected = await client.call("accounts.connect", { provider: "graph" });
    if (connected.status !== "connected") throw new Error(`connect answered ${connected.status}`);
    const { accountId } = connected;
    await harness.idle();
    expect(await client.call("accounts.list")).toEqual([
      { id: accountId, provider: "graph", displayName: "owner@example.com" },
    ]);
    expect(await client.call("overview.get", { accountId })).toMatchObject({ scanned: 3 });
    expect(await client.call("documents.index", { accountId })).toEqual({
      indexed: 0,
      more: false,
    });

    for (const [kind, folder] of [
      ["archive", "archive"],
      ["trash", "deleteditems"],
    ] as const) {
      const { batchId } = await client.call("cleanup.apply", {
        accountId,
        kind,
        messageIds: ["m1", "m2"],
        confirmed: true,
      });
      await eventually(() => expect(outlook.folderOf("m1")).toBe(folder));
      await client.call("cleanup.undo", { batchId });
      await eventually(() => expect(outlook.folderOf("m1")).toBe("inbox"));
    }
  });

  it("opens an email with the link Microsoft gives for it, and nothing for one that is gone", async () => {
    const harness = await startRuntimeHarness({ outlook: mailbox() });
    harness.oauth.signInAs("owner@example.com");
    const connected = await harness.client.call("accounts.connect", { provider: "graph" });
    if (connected.status !== "connected") throw new Error(`connect answered ${connected.status}`);
    const { accountId } = connected;
    const open = (messageId: string) =>
      harness.client.call("accounts.openEmail", { accountId, messageId });
    expect(await open("m2")).toEqual({ opened: true });
    expect(await open("gone")).toEqual({ opened: false });
    expect(harness.emails).toEqual([{ web: "https://outlook.live.com/owa/?ItemID=m2" }]);
    await harness.idle();
  });

  it.each(["90094", "900941", "900981"])(
    "says an administrator must approve on AADSTS%s",
    async (code) => {
      const { client, oauth } = await startRuntimeHarness({ outlook: mailbox() });
      oauth.denyNextConsent(`AADSTS${code}: made-up text.`);
      expect(await client.call("accounts.connect", { provider: "graph" })).toEqual({
        status: "failed",
        reason: "admin-approval",
      });
    },
  );

  it("does not connect an account whose mail access was left out", async () => {
    const { client, oauth } = await startRuntimeHarness({ outlook: mailbox() });
    oauth.grantOnly(["openid", "offline_access", "User.Read"]);
    oauth.signInAs("owner@example.com");
    expect(await client.call("accounts.connect", { provider: "graph" })).toEqual({
      status: "failed",
      reason: "mail-access",
    });
    expect(await client.call("accounts.list")).toEqual([]);
  });

  it("offers no Outlook without a Microsoft client id", async () => {
    const { client } = await startRuntimeHarness();
    expect(await client.call("accounts.providers")).toEqual({
      available: ["gmail", "yahoo", "icloud", "imap"],
    });
    expect(await client.call("accounts.connect", { provider: "graph" })).toEqual({
      status: "failed",
      reason: "not-configured",
    });
  });
});
