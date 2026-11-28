import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { startFakeGmailHttp } from "@pochimail/testing/fake-gmail-http";
import { createFakeGmailServer } from "@pochimail/testing/fake-gmail-server";
import { startFakeOAuthServer } from "@pochimail/testing/fake-oauth-server";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { startSorting } from "./onboarding.ts";

// The sign-in keeps its refresh token in the OS keychain; macOS and Windows CI runners have no unlocked one to hand a test, so this runs on Linux (the vault there is the same code path as a user without a keyring).
test.skip(process.platform !== "linux", "Real mode needs a keychain: Linux only for now.");

const ADDRESS = "person@example.test";
const MAILS = 6;

// Guards: a first run that breaks only when the real worker, the encrypted database, the key and the Gmail and sign-in clients run together.
test("real mode: Welcome, sign-in against the fake provider, first scan, and the same data after a relaunch", async () => {
  const oauth = await startFakeOAuthServer({ address: ADDRESS });
  const gmail = createFakeGmailServer();
  for (let n = 1; n <= MAILS; n += 1)
    gmail.add({
      id: `m${n}`,
      threadId: `t${n}`,
      receivedAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
      from: "sender@example.test",
      to: [ADDRESS],
      subject: `Subject ${n}`,
      snippet: `Snippet ${n}`,
      hasListUnsubscribe: n % 2 === 0,
      opened: false,
    });
  const http = await startFakeGmailHttp(gmail);
  const userData = mkdtempSync(join(tmpdir(), "pochimail-real-"));
  const seam = {
    oauth: {
      authorizeUrl: oauth.authorizeUrl,
      tokenUrl: oauth.tokenUrl,
      revokeUrl: oauth.revokeUrl,
    },
    gmailOrigin: http.origin,
  };
  try {
    const first = await launchApp({ real: { seam, userData } });
    let counts = "";
    try {
      const { page } = first;
      await first.open("/welcome");
      await page.getByRole("link", { name: copy("welcome.cta") }).click();
      await page.getByRole("button", { name: copy("connect.gmail") }).click();
      await expect(page.getByRole("button", { name: copy("setup.start") })).toBeVisible();
      await startSorting(page);
      const nav = page.getByRole("navigation", { name: "Main navigation" });
      await expect(nav).toContainText(copy("overview.title"));
      // The scan has stored and typed every message when the five type counts add up to what Gmail holds.
      await expect(async () => {
        counts = (await nav.innerText()).replace(/\s+/g, " ");
        const total = [...counts.matchAll(/ (\d[\d,]*)(?= |$)/g)].reduce(
          (sum, m) => sum + Number((m[1] ?? "0").replace(/,/g, "")),
          0,
        );
        expect(total).toBe(MAILS);
      }).toPass();
      expect(first.problems).toEqual([]);
    } finally {
      await first.close();
    }

    const second = await launchApp({ real: { seam, userData } });
    try {
      const { page } = second;
      await second.open("/overview");
      await expect(
        page.getByRole("heading", { level: 1, name: copy("overview.title") }),
      ).toBeVisible();
      const nav = page.getByRole("navigation", { name: "Main navigation" });
      await expect(async () =>
        expect((await nav.innerText()).replace(/\s+/g, " ")).toBe(counts),
      ).toPass();
      await second.open("/settings");
      await expect(page.getByRole("region", { name: "Accounts" }).getByText(ADDRESS)).toBeVisible();
      expect(second.problems).toEqual([]);
    } finally {
      await second.close();
    }
  } finally {
    await http.close();
    await oauth.close();
    rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
