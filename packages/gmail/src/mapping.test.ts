import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { expect, it } from "vitest";
import type { GmailAttachmentPart, GmailMetadata } from "./api.ts";
import { needsParts, toIncoming } from "./mapping.ts";

const identity = { workspaceId: "ws-a" as WorkspaceId, accountId: "acc-1" as AccountId };
const raw = (over: Partial<GmailMetadata> = {}): GmailMetadata => ({
  id: "m1",
  threadId: "t1",
  labelIds: ["INBOX", "UNREAD"],
  sizeEstimate: 900,
  internalDate: String(Date.UTC(2026, 0, 2)),
  payload: {
    mimeType: "multipart/alternative",
    filename: "",
    parts: [],
    headers: [
      { name: "From", value: "Ada <Ada@Example.com>" },
      { name: "To", value: 'a@example.com, "B" <b@example.com>' },
      { name: "List-Unsubscribe", value: "<mailto:u@example.com>" },
    ],
  },
  ...over,
});

// Guards: a record that stores more than ids, dates, flags and addresses, or flags that read wrong.
it("maps metadata to the minimal record with empty subject and snippet", () => {
  expect(toIncoming(raw(), identity)).toMatchObject({
    id: "m1",
    threadId: "t1",
    from: "ada@example.com",
    to: ["a@example.com", "b@example.com"],
    subject: "",
    snippet: "",
    receivedAt: "2026-01-02T00:00:00.000Z",
    hasListUnsubscribe: true,
    opened: false,
  });
  expect(
    toIncoming(
      raw({
        labelIds: ["INBOX"],
        payload: { ...raw().payload, headers: [{ name: "From", value: "a@example.com" }] },
      }),
      identity,
    ),
  ).toMatchObject({
    opened: true,
    hasListUnsubscribe: false,
  });
});

// Guards: a half-stored message when Gmail returns something we cannot use.
it("skips a message without a usable sender or date", () => {
  expect(toIncoming(raw({ payload: { ...raw().payload, headers: [] } }), identity)).toBeNull();
  expect(toIncoming(raw({ internalDate: "soon" }), identity)).toBeNull();
});

// Guards: every real message carrying "kept safe", or a signed or related message wrongly counted as having no file.
it("counts what the payload shows and leaves unknown what it cannot tell", () => {
  const payload = (
    mimeType: string,
    parts: GmailMetadata["payload"]["parts"] = [],
    filename = "",
  ) => ({ ...raw().payload, mimeType, filename, parts });
  const part = (filename: string) => ({ filename });
  const count = (p: GmailMetadata["payload"]) =>
    toIncoming(raw({ payload: p }), identity)?.savedCount;
  expect(count(payload("text/plain"))).toBe(0);
  expect(count(payload("multipart/alternative"))).toBe(0);
  expect(count(payload("multipart/alternative", [], "a.pdf"))).toBe(1);
  expect(count(payload("application/pdf", [], "a.pdf"))).toBe(1);
  expect(count(payload("application/pdf"))).toBeUndefined();
  expect(count(payload("multipart/signed"))).toBeUndefined();
  expect(count(payload("multipart/related"))).toBeUndefined();
  expect(count(payload("multipart/mixed", [part(""), part("a.pdf")]))).toBe(1);
  expect(count(payload("multipart/mixed"))).toBe(1);
  expect(toIncoming(raw({ payload: payload("multipart/signed") }), identity)).not.toHaveProperty(
    "savedCount",
  );
});

const headers = (from: string, to: string) => ({
  ...raw().payload,
  headers: [
    { name: "From", value: from },
    { name: "To", value: to },
  ],
});

// Guards: mail silently lost because its sender's address is unusual.
it.each([
  "x@пример.example",
  "news=daily@example.com",
  "shop&co@example.com",
  "josé@example.com",
  "a@my_host.example.com",
])("keeps a message from and to %s", (address) => {
  expect(toIncoming(raw({ payload: headers(`<${address}>`, address) }), identity)).toMatchObject({
    from: address,
    to: [address],
  });
});

// Guards: a whole message lost for one recipient that cannot be read as an address.
it("drops only the bad recipient", () => {
  const to = "a@example.com, broken@nodot, <b(c)@example.com>, d@example.com";
  expect(toIncoming(raw({ payload: headers("s@example.com", to) }), identity)?.to).toEqual([
    "a@example.com",
    "d@example.com",
  ]);
});

// Guards: "Unsubscribe" offered for a sender one click cannot reach.
it.each([
  ["<mailto:u@example.com>", "List-Unsubscribe=One-Click", false],
  ["<https://example.com/u>", undefined, false],
  ["<http://example.com/u>", "List-Unsubscribe=One-Click", false],
  ["<mailto:u@example.com>, <https://example.com/u>", "List-Unsubscribe=One-Click", true],
])("reads whether %s with %s can be unsubscribed with one click", (target, post, expected) => {
  const headers = [
    { name: "From", value: "ada@example.com" },
    { name: "List-Unsubscribe", value: target },
    ...(post === undefined ? [] : [{ name: "List-Unsubscribe-Post", value: post }]),
  ];
  const message = raw();
  const read = toIncoming({ ...message, payload: { ...message.payload, headers } }, identity);
  expect(read?.hasOneClickUnsubscribe).toBe(expected);
});

const node = (
  mimeType: string,
  parts: GmailAttachmentPart[] = [],
  over: Partial<GmailAttachmentPart> = {},
): GmailAttachmentPart => ({
  partId: "",
  mimeType,
  filename: "",
  headers: [],
  body: { size: 1 },
  parts,
  ...over,
});
const cid = [{ name: "Content-ID", value: "<logo>" }];
const picture = node("image/png", [], { filename: "logo.png", headers: cid });
const html = node("text/html");

// Guards: newsletters kept safe for their logos, or a mail with a real document offered for cleanup.
it("counts no file in a related message only when it holds text and embedded pictures", () => {
  const related = { ...raw().payload, mimeType: "multipart/related" };
  const count = (...parts: GmailAttachmentPart[]) =>
    toIncoming(raw({ payload: related }), identity, node("multipart/related", parts))?.savedCount;
  expect(count(html, picture)).toBe(0);
  expect(count(node("multipart/alternative", [node("text/plain"), html]), picture)).toBe(0);
  expect(count(html, node("application/pdf", [], { headers: cid }))).toBeUndefined();
  expect(count(html, node("image/png", [], { filename: "scan.png" }))).toBeUndefined();
  expect(count(html, node("image/tiff", [], { headers: cid }))).toBeUndefined();
  expect(count(html, node("text/html", [], { filename: "statement.html" }))).toBeUndefined();
  expect(count(html, node("multipart/mixed", [html]))).toBeUndefined();
  expect(count(node("multipart/alternative"), picture)).toBeUndefined();
  expect(count()).toBeUndefined();
});

// Guards: a second read of every message, or of personal related mail, which stays as it is.
it("asks for the parts of related bulk mail only", () => {
  const of = (mimeType: string, headers = raw().payload.headers) =>
    needsParts(raw({ payload: { ...raw().payload, mimeType, headers } }));
  expect(of("multipart/related")).toBe(true);
  expect(of("multipart/mixed")).toBe(false);
  expect(of("multipart/related", [])).toBe(false);
});
