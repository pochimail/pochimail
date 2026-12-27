import { beforeEach, describe, expect, it, vi } from "vitest";

const exposed: [string, Record<string, unknown>][] = [];
vi.mock("electron", () => ({
  contextBridge: {
    exposeInMainWorld: (key: string, api: Record<string, unknown>) => void exposed.push([key, api]),
  },
  ipcRenderer: {
    once: vi.fn(),
    on: vi.fn(),
    removeListener: vi.fn(),
    invoke: vi.fn(async () => null),
  },
}));

beforeEach(() => {
  exposed.length = 0;
  vi.resetModules();
});

describe("preload surface", () => {
  // Guards: the page must only ever see these methods; any new key (or a leaked ipcRenderer/Node) widens the attack surface.
  it("exposes one object with exactly the allowed methods and nothing else", async () => {
    await import("./preload.ts");
    expect(exposed).toHaveLength(1);
    const [key, api] = exposed[0] ?? ["", {}];
    expect(key).toBe("pochimail");
    expect(Object.keys(api).sort()).toEqual([
      "chooseFolder",
      "eraseEverything",
      "onOpenScreen",
      "openGmailMessage",
      "openGmailSearch",
      "openMailAppLink",
      "requestWorkerPort",
      "setWindowTheme",
      "showInFinder",
      "storage",
      "updates",
    ]);
    for (const [name, value] of Object.entries(api))
      if (name !== "storage" && name !== "updates") expect(typeof value).toBe("function");
    expect(Object.keys(api.updates as object).sort()).toEqual([
      "announcement",
      "checkNow",
      "dismiss",
      "download",
      "onChanged",
      "setAutoCheck",
      "state",
    ]);
    expect(Object.keys(api.storage as object).sort()).toEqual([
      "restart",
      "setPassphrase",
      "status",
      "storeUnprotected",
      "unlock",
    ]);
    for (const leaked of ["ipcRenderer", "require", "process", "electron", "send", "invoke", "on"])
      expect(api).not.toHaveProperty(leaked);
  });

  // Guards: the keychain-backed store stays in main/worker; no secret API reaches the page.
  it("never exposes a secret or keychain procedure", async () => {
    await import("./preload.ts");
    const api = exposed[0]?.[1] ?? {};
    for (const name of [
      "getSecret",
      "setSecret",
      "removeSecret",
      "protection",
      "secretStore",
      "serveSecrets",
    ])
      expect(api).not.toHaveProperty(name);
  });

  // Guards: a hostile page must not get a bad link as far as main; the preload rejects it first.
  it("validates arguments before calling main", async () => {
    await import("./preload.ts");
    const api = exposed[0]?.[1] as { openMailAppLink: (link: string) => Promise<void> };
    expect(() => api.openMailAppLink("https://evil.example")).toThrow();
  });

  // Guards: the page sending main anything but a theme name (a colour, a size) for the window buttons.
  it("passes only a theme name to the window-chrome call", async () => {
    await import("./preload.ts");
    const api = exposed[0]?.[1] as { setWindowTheme: (theme: string) => Promise<void> };
    expect(() => api.setWindowTheme("#000000")).toThrow();
  });

  // Guards: an empty or NUL-laced path, or a non-string folder reply, reaching the page or main unchecked.
  it("validates showInFinder arguments and the chooseFolder reply", async () => {
    const { ipcRenderer } = await import("electron");
    await import("./preload.ts");
    const api = exposed[0]?.[1] as {
      showInFinder: (path: string) => Promise<void>;
      chooseFolder: () => Promise<string | null>;
    };
    expect(() => api.showInFinder("")).toThrow();
    expect(() => api.showInFinder("a\0b")).toThrow();
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce(42);
    await expect(api.chooseFolder()).rejects.toThrow();
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce("/Users/me/Exports");
    await expect(api.chooseFolder()).resolves.toBe("/Users/me/Exports");
  });

  // Guards: a short passphrase reaching main, or an answer carrying anything but a status word back to the page.
  it("validates storage arguments before main and storage answers before the page", async () => {
    const { ipcRenderer } = await import("electron");
    await import("./preload.ts");
    const api = exposed[0]?.[1] as {
      storage: {
        setPassphrase: (value: string) => Promise<string>;
        unlock: (value: string) => Promise<string>;
        status: () => Promise<string>;
      };
    };
    const { storage } = api;
    vi.mocked(ipcRenderer.invoke).mockClear();
    await expect(storage.setPassphrase("elevenchars")).rejects.toThrow();
    await expect(storage.unlock("x".repeat(257))).rejects.toThrow();
    expect(ipcRenderer.invoke).not.toHaveBeenCalled();
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce("0123456789abcdef");
    await expect(storage.status()).rejects.toThrow();
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce("ready");
    await expect(storage.setPassphrase("twelve chars")).resolves.toBe("ready");
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce("wrong-passphrase");
    await expect(storage.unlock("short")).resolves.toBe("wrong-passphrase");
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce("blocked");
    await expect(storage.status()).resolves.toBe("blocked");
  });

  // Guards: a notification click reaching the page with anything but a screen name, or being lost before the page subscribes.
  it("hands the page only a known screen, including one that arrived before it subscribed", async () => {
    const { ipcRenderer } = await import("electron");
    await import("./preload.ts");
    const api = exposed[0]?.[1] as { onOpenScreen: (l: (screen: string) => void) => () => void };
    const deliver = vi
      .mocked(ipcRenderer.on)
      .mock.calls.find(([channel]) => channel === "notifications:open-screen")?.[1] as (
      event: unknown,
      screen: unknown,
    ) => void;
    const seen: string[] = [];

    deliver({}, "overview");
    deliver({}, "review");
    deliver({}, "https://evil.example");
    const stop = api.onOpenScreen((screen) => void seen.push(screen));
    deliver({}, "overview");
    deliver({}, { screen: "overview" });
    stop();
    deliver({}, "overview");

    expect(seen).toEqual(["overview", "overview"]);
  });

  // Guards: the Download call taking a URL from the page, or a bad version or answer crossing the bridge unchecked.
  it("gives Download no argument and validates update arguments and answers", async () => {
    const { ipcRenderer } = await import("electron");
    await import("./preload.ts");
    const { updates } = (exposed[0]?.[1] ?? {}) as {
      updates: {
        download: (...args: unknown[]) => Promise<void>;
        dismiss: (version: string) => Promise<void>;
        setAutoCheck: (enabled: unknown) => Promise<void>;
        checkNow: () => Promise<unknown>;
        onChanged: (listener: () => void) => () => void;
      };
    };
    vi.mocked(ipcRenderer.invoke).mockClear();
    await updates.download("https://evil.example");
    expect(ipcRenderer.invoke).toHaveBeenLastCalledWith("update:download");
    expect(() => updates.dismiss("1.2.3; rm")).toThrow();
    expect(() => updates.setAutoCheck("yes")).toThrow();
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce({ status: "available", version: "x" });
    await expect(updates.checkNow()).rejects.toThrow();
    const stop = updates.onChanged(() => undefined);
    expect(ipcRenderer.on).toHaveBeenCalledWith("update:changed", expect.any(Function));
    stop();
    expect(ipcRenderer.removeListener).toHaveBeenCalled();
  });

  // Guards: the worker port delivered twice, to a page that did not ask, or lost when the page asks first.
  it("hands the page the worker port once, whichever of the port and the request comes first", async () => {
    const { ipcRenderer } = await import("electron");
    const post = vi.fn();
    vi.stubGlobal("window", { postMessage: post });
    await import("./preload.ts");
    const api = exposed[0]?.[1] as { requestWorkerPort: () => void };
    const arrive = vi
      .mocked(ipcRenderer.once)
      .mock.calls.find(([c]) => c === "worker-port")?.[1] as (event: { ports: unknown[] }) => void;
    const port = {};
    arrive({ ports: [port] });
    expect(post).not.toHaveBeenCalled();
    api.requestWorkerPort();
    expect(post).toHaveBeenCalledWith("pochimail:worker-port", "*", [port]);
    api.requestWorkerPort();
    expect(post).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();

    vi.resetModules();
    const early = vi.fn();
    vi.stubGlobal("window", { postMessage: early });
    await import("./preload.ts");
    const second = exposed[1]?.[1] as { requestWorkerPort: () => void };
    second.requestWorkerPort();
    expect(early).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  // Guards: an id or address that could change the Gmail link reaching main.
  it("validates openGmailMessage arguments before calling main", async () => {
    await import("./preload.ts");
    const api = exposed[0]?.[1] as {
      openGmailMessage: (message: { account: string; messageId: string }) => Promise<void>;
    };
    expect(() => api.openGmailMessage({ account: "a@b.example", messageId: "a/#b" })).toThrow();
    expect(() => api.openGmailMessage({ account: "nobody", messageId: "abc" })).toThrow();
  });

  // Guards: a valid call not reaching main, or an answer shape changing on the way to the page.
  it("sends valid calls to main on their own channel and returns validated answers", async () => {
    const { ipcRenderer } = await import("electron");
    await import("./preload.ts");
    const api = exposed[0]?.[1] as {
      openMailAppLink: (link: string) => Promise<void>;
      showInFinder: (path: string) => Promise<void>;
      updates: {
        state: () => Promise<unknown>;
        dismiss: (version: string) => Promise<void>;
        announcement: () => Promise<unknown>;
      };
      storage: { storeUnprotected: () => Promise<unknown> };
    };
    vi.mocked(ipcRenderer.invoke).mockClear();
    await api.openMailAppLink("mailto:someone@example.test");
    await api.showInFinder("/Users/me/Exports");
    await api.updates.dismiss("1.2.3");
    expect(vi.mocked(ipcRenderer.invoke).mock.calls.map(([channel]) => channel)).toEqual([
      "os:open-mail-app-link",
      "os:show-in-finder",
      "update:dismiss",
    ]);
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce({ nonsense: true });
    await expect(api.updates.state()).rejects.toThrow();
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce(42);
    await expect(api.updates.announcement()).rejects.toThrow();
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce("0123456789abcdef");
    await expect(api.storage.storeUnprotected()).rejects.toThrow();
  });
});
