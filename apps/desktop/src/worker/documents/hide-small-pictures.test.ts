// Guards: a hidden picture still counted or saved, a hide that touches the mailbox, or Show them again restoring another hide.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  closeHarnesses,
  eventually,
  startRuntimeHarness,
} from "#test-support/accounts-runtime-harness.ts";

afterEach(closeHarnesses);
const folders: string[] = [];
afterEach(() => {
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const ADDRESS = "first@example.test";

it("hides small pictures from the counts and Save all, leaves Gmail alone, and shows exactly them again", async () => {
  const h = await startRuntimeHarness();
  const gmail = h.mailbox(ADDRESS);
  gmail.add({
    id: "m1",
    threadId: "t-m1",
    receivedAt: new Date(Date.UTC(2026, 0, 2)).toISOString(),
    from: "sender@example.test",
    to: [ADDRESS],
    subject: "Subject",
    snippet: "Snippet",
    hasListUnsubscribe: false,
    opened: true,
  });
  gmail.attach("m1", { name: "a.pdf", mimeType: "application/pdf", bytes: new Uint8Array(2000) });
  gmail.attach("m1", { name: "b.png", mimeType: "image/png", bytes: new Uint8Array(30_000) });
  const accountId = await h.connect(ADDRESS);
  await eventually(() =>
    expect(h.events).toContainEqual(expect.objectContaining({ type: "ScanCompleted", accountId })),
  );
  const accountIds = [accountId];
  for (let more = true; more; ) more = (await h.client.call("documents.index", { accountId })).more;
  const types = () => h.client.call("documents.otherTypes", { accountIds });
  const other = async () =>
    (await h.client.call("documents.kinds", { accountIds })).kinds.find((k) => k.kind === "other");
  expect((await types()).counts).toMatchObject({ "small-picture": 1, pdf: 1, image: 0 });
  const labels = gmail.labelsOf("m1");

  const hide = await h.client.call("documents.hideSmallPictures", { accountIds });
  expect(hide.count).toBe(1);
  expect(await types()).toMatchObject({ hidden: 1, lastHide: { at: hide.at, count: 1 } });
  expect(await other()).toMatchObject({ count: 1 });
  expect(gmail.labelsOf("m1")).toEqual(labels);
  const target = mkdtempSync(join(tmpdir(), "pochimail-hidden-"));
  folders.push(target);
  h.pickFolder(target);
  await h.client.call("documents.chooseFolder", { kind: null });
  expect(await h.client.call("documents.save", { accountIds })).toMatchObject({ saved: 1 });

  expect(await h.client.call("documents.showHidden", { accountIds, at: hide.at })).toEqual({
    count: 1,
  });
  expect(await types()).toMatchObject({ hidden: 0, lastHide: null });
  expect(await other()).toMatchObject({ count: 2, saved: 1 });
});
