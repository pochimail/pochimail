import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { startFakeGmailHttp } from "@pochimail/testing/fake-gmail-http";
import { createFakeGmailServer } from "@pochimail/testing/fake-gmail-server";
import { startFakeImapServer } from "@pochimail/testing/fake-imap-server";
import { startFakeModelHttp } from "@pochimail/testing/fake-model-http";
import { startFakeOAuthServer } from "@pochimail/testing/fake-oauth-server";
import { makeIncomingMessage } from "@pochimail/testing/fixtures";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { startChecking } from "./onboarding.ts";
import { expectAccessible, expectKeyboardFocus } from "./test-support/accessibility.ts";
import { expectDialogSpoken } from "./test-support/dialog.ts";

const ADDRESS = "person@example.test";
const MAILS = 6;

const MODEL_PATH = `/e2e/model/resolve/${"a".repeat(40)}/model.bin`;
const MODEL_BYTES = Uint8Array.from({ length: 50_000 }, (_unused, at) => (at * 7) % 251);
const MODELS_MANIFEST = {
  models: [
    {
      id: "e2e-embedding",
      tiers: ["T0", "T1", "T2"],
      name: "Test model",
      publisher: "Test",
      license: "MIT",
      files: [
        {
          name: "model.bin",
          url: `https://huggingface.co${MODEL_PATH}`,
          bytes: MODEL_BYTES.length,
          sha256: createHash("sha256").update(MODEL_BYTES).digest("hex"),
        },
      ],
    },
  ],
};

// Guards: a first run that breaks only when the real worker, the encrypted database, the key and the Gmail and sign-in clients run together.
test("real mode: Welcome, sign-in against the fake provider, first scan, and the same data after a relaunch", async () => {
  const oauth = await startFakeOAuthServer({ address: ADDRESS });
  const gmail = createFakeGmailServer();
  for (let n = 1; n <= MAILS; n += 1)
    gmail.add({
      id: `m${n}`,
      threadId: `t${n}`,
      receivedAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
      from: n % 2 === 0 ? "newsletter@example.test" : "sender@example.test",
      to: [ADDRESS],
      subject: `Subject ${n}`,
      snippet: `Snippet ${n}`,
      hasListUnsubscribe: n % 2 === 0,
      opened: false,
    });
  const http = await startFakeGmailHttp(gmail);
  const models = await startFakeModelHttp({ [MODEL_PATH]: MODEL_BYTES }, { hold: true });
  const userData = mkdtempSync(join(tmpdir(), "pochimail-real-"));
  const seam = {
    oauth: {
      authorizeUrl: oauth.authorizeUrl,
      tokenUrl: oauth.tokenUrl,
      revokeUrl: oauth.revokeUrl,
    },
    apiOrigin: http.origin,
    models: { origin: models.origin, manifest: MODELS_MANIFEST },
  };
  const reconnectMarker = join(userData, "reconnect-needed");
  try {
    // As left by an upgrade that set old data aside: the line stays until an account is connected.
    writeFileSync(reconnectMarker, "");
    const before = await launchApp({ real: { seam, userData } });
    try {
      await before.open("/connect");
      await expect(before.page.getByText(copy("welcome.reconnect"))).toBeVisible();
    } finally {
      await before.close();
    }

    const first = await launchApp({ real: { seam, userData } });
    let counts = "";
    try {
      const { page } = first;
      await first.open("/connect");
      await expect(page.getByText(copy("welcome.reconnect"))).toBeVisible();
      // Guards: the demo badge on a real mailbox.
      await expect(page.locator('[data-slot="demo-badge"]')).toHaveCount(0);
      await page
        .getByRole("button", { name: copy("connect.provider", { provider: "Gmail" }) })
        .click();
      await expect(page.getByRole("button", { name: copy("setup.start") })).toBeVisible();
      const brain = page.getByRole("status").filter({ hasText: copy("models.title") });
      await expect(brain).toBeVisible();
      await expect(brain).not.toContainText("e2e-embedding");
      models.release();
      await expect(brain).toBeHidden();
      await startChecking(page);
      const mailbox = page.getByRole("region", { name: copy("overview.mailbox.title") });
      const rowCounts = mailbox.locator('[data-slot="ledger-count"]');
      await expect
        .poll(async () =>
          (await rowCounts.allInnerTexts()).reduce((sum, count) => sum + Number(count), 0),
        )
        .toBe(MAILS);
      counts = (await mailbox.innerText()).replace(/\s+/g, " ");
      await first.open("/cleanup");
      await expect(
        page.getByRole("link", { name: copy("cleanup.move.review", { count: 1 }) }),
      ).toBeVisible();
      expect(first.problems).toEqual([]);
    } finally {
      await first.close();
    }

    const second = await launchApp({ real: { seam, userData } });
    try {
      const { page } = second;
      expect(existsSync(reconnectMarker)).toBe(false);
      await second.open("/overview");
      await expect(
        page.getByRole("heading", { level: 1, name: copy("overview.title") }),
      ).toBeVisible();
      const mailbox = page.getByRole("region", { name: copy("overview.mailbox.title") });
      await expect(async () =>
        expect((await mailbox.innerText()).replace(/\s+/g, " ")).toBe(counts),
      ).toPass();
      await second.open("/settings");
      await expect(page.getByRole("region", { name: "Accounts" }).getByText(ADDRESS)).toBeVisible();
      expect(second.problems).toEqual([]);

      await page.getByText(copy("ai.details"), { exact: true }).click();
      const remove = page.getByRole("button", { name: `${copy("ai.delete")}: Test model` });
      await remove.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectAccessible(page, "delete model dialog", '[role="dialog"]');
      await expectKeyboardFocus(page, "delete model dialog");
      await page.keyboard.press("Escape");
      await expectDialogSpoken(page, remove, /Test model/u, /\S/u);

      writeFileSync(join(userData, "statement.pdf"), "saved");
      await second.app.evaluate(({ app }) => {
        app.relaunch = () => {};
      });
      const quit = second.app.waitForEvent("close");
      await page.getByRole("button", { name: copy("erase.open") }).click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: copy("erase.confirm") })
        .click();
      await quit;
      expect(oauth.requests().some((request) => request.path === "/revoke")).toBe(true);
    } finally {
      await second.close();
    }

    const third = await launchApp({ real: { seam, userData }, storage: "kept" });
    try {
      await expect(
        third.page.getByRole("button", { name: copy("connect.provider", { provider: "Gmail" }) }),
      ).toBeVisible();
      for (const gone of ["secrets.json", "models", "erase.pending"])
        expect(existsSync(join(userData, gone)), gone).toBe(false);
      expect(readFileSync(join(userData, "statement.pdf"), "utf8")).toBe("saved");
      expect(third.problems).toEqual([]);
    } finally {
      await third.close();
    }
  } finally {
    await models.close();
    await http.close();
    await oauth.close();
    rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

// Guards: a computer with no password manager asked for a passphrase, a sign-in token on its disk, or no word about signing in again.
test("real mode with no password manager: no question, sign-in for this launch only", async () => {
  test.skip(process.platform !== "linux", "Only Linux can lack a password manager.");
  const oauth = await startFakeOAuthServer({ address: ADDRESS });
  const http = await startFakeGmailHttp(createFakeGmailServer());
  const models = await startFakeModelHttp({ [MODEL_PATH]: MODEL_BYTES });
  const userData = mkdtempSync(join(tmpdir(), "pochimail-no-keyring-"));
  const real = {
    userData,
    seam: {
      oauth: {
        authorizeUrl: oauth.authorizeUrl,
        tokenUrl: oauth.tokenUrl,
        revokeUrl: oauth.revokeUrl,
      },
      apiOrigin: http.origin,
      models: { origin: models.origin, manifest: MODELS_MANIFEST },
    },
  };
  try {
    const first = await launchApp({ real, storage: "new" });
    try {
      await first.open("/connect");
      await expect(first.page.getByText(copy("signIn.eachLaunch"))).toBeVisible();
      await expect(first.page.getByRole("dialog")).toBeHidden();
      await expectAccessible(first.page, "welcome, sign-in per launch", "main");
      await first.page
        .getByRole("button", { name: copy("connect.provider", { provider: "Gmail" }) })
        .click();
      await expect(first.page.getByRole("button", { name: copy("setup.start") })).toBeVisible();
      expect(existsSync(join(userData, "db.key.plain"))).toBe(true);
      expect(existsSync(join(userData, "secrets.json"))).toBe(false);
      expect(first.problems).toEqual([]);
    } finally {
      await first.close();
    }

    const second = await launchApp({ real, storage: "kept" });
    try {
      await second.open("/overview");
      await expect(second.page.getByText(copy("signIn.eachLaunch"))).toBeVisible();
      await expect(
        second.page.getByRole("button", {
          name: copy("state.reconnect.action", { provider: "Gmail" }),
        }),
      ).toBeVisible();
      expect(second.problems).toEqual([]);
    } finally {
      await second.close();
    }
  } finally {
    await models.close();
    await http.close();
    await oauth.close();
    rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

// Guards: an IMAP account that connects in the worker's tests and not in the app: the form, TLS in the app's own runtime, clean up or undo.
test("real mode with an IMAP account: connect, read, archive and undo", async () => {
  const oauth = await startFakeOAuthServer({ address: ADDRESS });
  const imap = await startFakeImapServer({ folders: { Archive: "\\Archive", Trash: "\\Trash" } });
  for (let n = 1; n <= MAILS; n += 1)
    imap.add(makeIncomingMessage(n, { from: "news@shop.example.test", hasListUnsubscribe: true }), {
      text: "Hello",
      fromName: "Shop News",
    });
  const models = await startFakeModelHttp({ [MODEL_PATH]: MODEL_BYTES });
  const userData = mkdtempSync(join(tmpdir(), "pochimail-imap-"));
  const seam = {
    oauth: {
      authorizeUrl: oauth.authorizeUrl,
      tokenUrl: oauth.tokenUrl,
      revokeUrl: oauth.revokeUrl,
    },
    apiOrigin: oauth.authorizeUrl,
    mailCa: imap.endpoint.ca,
    models: { origin: models.origin, manifest: MODELS_MANIFEST },
  };
  const running = await launchApp({ real: { seam, userData } });
  try {
    const { page } = running;
    await running.open("/connect");
    await page.getByRole("button", { name: copy("connect.choose") }).click();
    await page.getByRole("menuitem", { name: "IMAP" }).click();
    await page.getByLabel(copy("connect.password.address")).fill("owner@example.com");
    await page.getByLabel(copy("connect.password.server", { provider: "IMAP" })).fill("127.0.0.1");
    await page.getByLabel(copy("connect.password.port")).fill(String(imap.endpoint.port));
    const password = page.getByLabel(copy("connect.password.password"));
    const submit = page.getByRole("button", { name: copy("connect.password.submit") });
    await password.fill("wrong");
    await submit.click();
    await expect(page.getByRole("alert")).toHaveText(copy("connect.password.wrongPassword"));
    await expect(password).toHaveValue("");
    await password.fill("app-password");
    await submit.click();
    await startChecking(page);

    await page
      .getByRole("navigation", { name: copy("nav.label") })
      .getByRole("link", { name: copy("nav.cleanUp") })
      .click();
    await page.getByRole("link", { name: copy("cleanup.move.review", { count: 1 }) }).click();
    await page.getByRole("button", { name: /^Archive [\d,]+ emails?$/u }).click();
    await expect.poll(() => imap.folder("Archive")?.length).toBe(MAILS);
    await page.getByRole("button", { name: copy("section.undo") }).click();
    await expect.poll(() => imap.folder("INBOX")?.length).toBe(MAILS);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
    imap.close();
    await models.close();
    await oauth.close();
    rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
