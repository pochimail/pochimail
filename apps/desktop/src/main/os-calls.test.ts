import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gmailMessageUrl } from "#shared/gmail-message.ts";
import { gmailSearchUrl } from "#shared/gmail-search.ts";
import { osChannels } from "#shared/os-calls.ts";
import { type OsCallDeps, registerOsCalls } from "./os-calls.ts";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});
const tempDir = () => {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), "pochimail-os-")));
  made.push(dir);
  return dir;
};

const setup = (folders: string[] = []) => {
  const handlers = new Map<string, (event: never, ...args: unknown[]) => unknown>();
  const deps = {
    ipc: { handle: (channel, listener) => void handlers.set(channel, listener as never) },
    openExternal: vi.fn(async () => {}),
    showItemInFolder: vi.fn(),
    chooseFolder: vi.fn(async () => "/Users/me/Exports"),
    isAppUrl: (url: string) => url.startsWith("file:///app/"),
    scope: () => ({ folders, gmailAccounts: ["owner@example.test"] }),
    eraseEverything: vi.fn(),
  } satisfies OsCallDeps;
  registerOsCalls(deps);
  const app = { senderFrame: { url: "file:///app/index.html" } } as never;
  return { handlers, deps, app };
};

describe("main-process OS calls", () => {
  // Guards: main must stay a thin OS shim. Any extra ipcMain channel is a path for mail data or a wider attack surface.
  it("registers exactly the OS channels and nothing mail related", () => {
    const { handlers } = setup();
    expect([...handlers.keys()].sort()).toEqual(Object.values(osChannels).sort());
  });

  // Guards: a compromised renderer must not turn "open mail app" into "open any URL or run a local file".
  it("opens mail-app links only, never web or file URLs", async () => {
    const { handlers, deps, app } = setup();
    const open = handlers.get(osChannels.openMailAppLink);
    await open?.(app, "mailto:someone@example.com");
    expect(deps.openExternal).toHaveBeenCalledWith("mailto:someone@example.com");
    for (const bad of [
      "https://evil.example/x",
      "file:///etc/passwd",
      "javascript:alert(1)",
      "nope",
      42,
    ])
      expect(() => open?.(app, bad)).toThrow();
    expect(deps.openExternal).toHaveBeenCalledTimes(1);
  });

  // Guards: Open in Gmail launching any other web page, or a link the page assembled itself.
  it("opens only a Gmail search link built by gmailSearchUrl", async () => {
    const { handlers, deps, app } = setup();
    const open = handlers.get(osChannels.openGmailSearch);
    const url = gmailSearchUrl({ account: "owner@example.test", domain: "news.example" });
    await open?.(app, url);
    expect(deps.openExternal).toHaveBeenCalledWith(url);
    for (const bad of ["https://evil.example/x", `${url}&x`, "mailto:a@b.c", 42])
      expect(() => open?.(app, bad)).toThrow();
    expect(deps.openExternal).toHaveBeenCalledTimes(1);
  });

  // Guards: a frame that is not our page (an injected iframe, a navigated window) must not reach the OS.
  it("refuses calls from a sender that is not the app page", () => {
    const { handlers, deps } = setup();
    const stranger = { senderFrame: { url: "https://evil.example/" } } as never;
    expect(() => handlers.get(osChannels.showInFinder)?.(stranger, "/tmp")).toThrow(
      "unknown sender",
    );
    expect(deps.showItemInFolder).not.toHaveBeenCalled();
  });

  it("returns the chosen folder or null when the dialog is cancelled", async () => {
    const { handlers, deps, app } = setup();
    await expect(handlers.get(osChannels.chooseFolder)?.(app)).resolves.toBe("/Users/me/Exports");
    deps.chooseFolder.mockResolvedValueOnce(null as never);
    await expect(handlers.get(osChannels.chooseFolder)?.(app)).resolves.toBeNull();
  });

  // Guards: a saved file that cannot be revealed, or the reveal reaching a path outside the saved-document folders.
  it("reveals a file of a saved-document folder, also when the folder is reached by a link", async () => {
    const saved = tempDir();
    const link = join(tempDir(), "linked");
    symlinkSync(saved, link);
    writeFileSync(join(saved, "a.pdf"), "a");
    const { handlers, deps, app } = setup([link]);
    await handlers.get(osChannels.showInFinder)?.(app, join(link, "a.pdf"));
    expect(deps.showItemInFolder).toHaveBeenCalledWith(join(saved, "a.pdf"));
  });

  it.each([
    ["another folder", (_saved: string, other: string) => join(other, "secret")],
    ["a traversal", (saved: string, other: string) => `${saved}/../${basename(other)}/secret`],
    ["a link that leaves the folder", (saved: string) => join(saved, "escape", "secret")],
    ["a sibling with the same prefix", (saved: string) => `${saved}-evil/secret`],
    ["a moved file", (saved: string) => join(saved, "gone.pdf")],
  ])("refuses to reveal %s", async (_case, pathOf) => {
    const root = tempDir();
    const [saved, other, sibling] = ["saved", "other", "saved-evil"].map((name) => {
      const dir = join(root, name);
      mkdirSync(dir);
      writeFileSync(join(dir, "secret"), "s");
      return dir;
    }) as [string, string, string];
    symlinkSync(other, join(saved, "escape"));
    expect(sibling.startsWith(saved)).toBe(true);
    const { handlers, deps, app } = setup([saved]);
    await expect(
      handlers.get(osChannels.showInFinder)?.(app, pathOf(saved, other)),
    ).rejects.toThrow();
    expect(deps.showItemInFolder).not.toHaveBeenCalled();
  });

  // Guards: a folder that cannot be reached blocking the files of the other folders.
  it("still reveals files when another saved folder cannot be reached", async () => {
    const saved = tempDir();
    writeFileSync(join(saved, "a.pdf"), "a");
    const { handlers, deps, app } = setup([join(saved, "unplugged"), saved]);
    await handlers.get(osChannels.showInFinder)?.(app, join(saved, "a.pdf"));
    expect(deps.showItemInFolder).toHaveBeenCalledOnce();
  });

  // Guards: Open in Gmail taking a link from the page, another mailbox, or an id that changes the URL.
  it("opens one message of a connected Gmail account, built from its id", async () => {
    const { handlers, deps, app } = setup();
    const open = handlers.get(osChannels.openGmailMessage);
    const message = { account: "owner@example.test", messageId: "18c2f0a1b2c3d4e5" };
    await open?.(app, message);
    expect(deps.openExternal).toHaveBeenCalledWith(
      "https://mail.google.com/mail/u/owner%40example.test/#all/18c2f0a1b2c3d4e5",
    );
    expect(gmailMessageUrl(message)).toBe(deps.openExternal.mock.calls[0]?.at(0));
    for (const bad of [
      { ...message, account: "stranger@example.test" },
      { ...message, messageId: "../#inbox" },
      { ...message, messageId: "a?b=1" },
      { ...message, messageId: "" },
      "https://mail.google.com/",
    ])
      expect(() => open?.(app, bad)).toThrow();
    expect(deps.openExternal).toHaveBeenCalledTimes(1);
  });
});
