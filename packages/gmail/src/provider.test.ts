// Guards: "Open email" landing on an error page, or in another of the accounts signed in to the browser.

import { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { createGmailProvider } from "./provider.ts";

const unused = () => {
  throw new Error("a link needs no request");
};

it("links a message in the account named by its address", async () => {
  const provider = createGmailProvider({
    workspaceId: unwrap(WorkspaceId("ws_1")),
    accountId: unwrap(AccountId("acc_1")),
    address: "jane.doe+tag@example.com",
    http: { request: unused, perMinute: 60 },
    tokens: { token: unused, refresh: unused },
  });
  expect(
    unwrap(
      await provider.messageLink(
        unwrap(MessageId("18c2a4f0b1d2e3f4")),
        new AbortController().signal,
      ),
    ),
  ).toEqual({
    webUrl:
      "https://mail.google.com/mail/?authuser=jane.doe%2Btag%40example.com#all/18c2a4f0b1d2e3f4",
  });
});
