import { expect, it } from "vitest";
import {
  createBrowserOpener,
  createEmailApps,
  isSignInUrl,
  isWebMailPage,
  serveEmailApps,
  serveOpenBrowser,
} from "./open-browser.ts";

const connected = () => {
  let serve: (data: unknown) => void = () => undefined;
  let receive: (data: unknown) => void = () => undefined;
  const transportA = {
    post: (message: unknown) => receive(message),
    onMessage: (handler: (data: unknown) => void) => {
      serve = handler;
    },
  };
  const transportB = {
    post: (message: unknown) => serve(message),
    onMessage: (handler: (data: unknown) => void) => {
      receive = handler;
    },
  };
  return { transportA, transportB };
};

it("only provider consent URLs on https are accepted (guards a compromised worker opening arbitrary links)", () => {
  expect(isSignInUrl("https://accounts.google.com/o/oauth2/v2/auth?client_id=x")).toBe(true);
  expect(isSignInUrl("https://login.microsoftonline.com/common/oauth2/v2.0/authorize")).toBe(true);
  expect(isSignInUrl("http://accounts.google.com/o/oauth2/v2/auth")).toBe(false);
  expect(isSignInUrl("https://accounts.google.com:8443/x")).toBe(false);
  expect(isSignInUrl("https://evil.example.com/?accounts.google.com")).toBe(false);
  expect(isSignInUrl("https://user:pass@accounts.google.com/")).toBe(false);
  expect(isSignInUrl("file:///etc/passwd")).toBe(false);
  expect(isSignInUrl("not a url")).toBe(false);
});

it("only known webmail is accepted for an email (guards a link from elsewhere being opened)", () => {
  expect(isWebMailPage("https://outlook.office365.com/owa/?ItemID=a")).toBe(true);
  expect(isWebMailPage("https://outlook.live.com/owa/?ItemID=a")).toBe(true);
  expect(isWebMailPage("http://outlook.live.com/owa/")).toBe(false);
  expect(isWebMailPage("https://outlook.live.com.evil.example/owa/")).toBe(false);
  expect(isWebMailPage("https://user@outlook.office.com/")).toBe(false);
});

it("opens an accepted consent URL and reports success (guards a sign-in page that never opens)", async () => {
  const { transportA, transportB } = connected();
  const opened: string[] = [];
  serveOpenBrowser(transportA, async (url) => {
    opened.push(url);
  });
  const openBrowser = createBrowserOpener(transportB);
  await openBrowser("https://accounts.google.com/o/oauth2/v2/auth?state=s");
  expect(opened).toEqual(["https://accounts.google.com/o/oauth2/v2/auth?state=s"]);
});

it("refuses a non-provider URL without opening anything (guards the browser launching an unvetted link)", async () => {
  const { transportA, transportB } = connected();
  const opened: string[] = [];
  serveOpenBrowser(transportA, async (url) => {
    opened.push(url);
  });
  const openBrowser = createBrowserOpener(transportB);
  await expect(openBrowser("https://evil.example.com/sign-in")).rejects.toThrow();
  expect(opened).toEqual([]);
});

it("reports a browser that could not be opened instead of resolving silently (guards a dead sign-in spinner)", async () => {
  const { transportA, transportB } = connected();
  serveOpenBrowser(transportA, async () => {
    throw new Error("no browser");
  });
  await expect(
    createBrowserOpener(transportB)("https://accounts.google.com/o/oauth2/v2/auth"),
  ).rejects.toThrow();
});

it("gives up when main never answers (guards a worker waiting forever)", async () => {
  const { transportB } = connected();
  await expect(
    createBrowserOpener(transportB, 10)("https://accounts.google.com/o/oauth2/v2/auth"),
  ).rejects.toThrow();
});

// Guards: a button that opens nothing, or a compromised worker reaching any other page of a provider.
it("opens a provider's app-password page and nothing else on its site", async () => {
  const { transportA, transportB } = connected();
  const opened: string[] = [];
  serveOpenBrowser(transportA, async (url) => {
    opened.push(url);
  });
  const openBrowser = createBrowserOpener(transportB);
  await openBrowser("https://account.apple.com/");
  await openBrowser("https://login.yahoo.com/account/security");
  await expect(openBrowser("https://login.yahoo.com/account/security?next=x")).rejects.toThrow();
  await expect(openBrowser("https://account.apple.com/sign-in")).rejects.toThrow();
  expect(opened).toEqual([
    "https://account.apple.com/",
    "https://login.yahoo.com/account/security",
  ]);
});

it("asks main whether a mail app exists and has it open an email (guards a silent or hanging button)", async () => {
  const { transportA, transportB } = connected();
  const targets: unknown[] = [];
  serveEmailApps(transportA, {
    hasMailApp: async () => true,
    open: async (target) => {
      targets.push(target);
      if (target.web === undefined) throw new Error("no app");
      return true;
    },
  });
  const apps = createEmailApps(transportB);
  expect(await apps.hasMailApp()).toBe(true);
  expect(await apps.open({ web: "https://mail.google.com/x" })).toBe(true);
  expect(await apps.open({ messageId: "<a@b>" })).toBe(false);
  expect(targets).toEqual([{ web: "https://mail.google.com/x" }, { messageId: "<a@b>" }]);
});

it("answers no when main does not (guards a button that waits forever)", async () => {
  const silent = { post: () => undefined, onMessage: () => undefined };
  expect(await createEmailApps(silent, 10).hasMailApp()).toBe(false);
});
