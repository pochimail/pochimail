import { join } from "node:path";
import { createLogger } from "@pochimail/logger/logger";
import { t } from "@pochimail/ui/i18n/format.ts";
import { localeFromLanguages } from "@pochimail/ui/i18n/locale.ts";
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  MessageChannelMain,
  Notification,
  nativeImage,
  nativeTheme,
  powerMonitor,
  safeStorage,
  session,
  shell,
  Tray,
  utilityProcess,
} from "electron";
import { demoScale } from "../shared/demo.ts";
import { type NotificationScreen, openScreenChannel } from "../shared/notifications.ts";
import { databasePathFor } from "./database-path.ts";
import { e2eVaultOr } from "./e2e-vault.ts";
import { hostEnvironments } from "./host-env.ts";
import { registerOsCalls } from "./os-calls.ts";
import { createSecretVault, type SecretVault } from "./secret-vault.ts";
import {
  hardenWebContents,
  isAppUrl,
  isRequestAllowed,
  sessionEgress,
  webPreferences,
} from "./security.ts";
import { focusOrCreateWindow, holdSingleInstanceLock } from "./single-instance.ts";
import { smokeRuntimes } from "./smoke-runtimes.ts";
import { smokeStorage } from "./smoke-storage.ts";
import { registerStorageCalls } from "./storage-calls.ts";
import { createStorageGate, type StorageGate } from "./storage-gate.ts";
import { createAppTray } from "./tray.ts";
import { startUpdates } from "./updater/start-updates.ts";
import { registerWindowChrome, windowChromeOptions } from "./window-chrome.ts";
import { createWorkerLifecycle, type WorkerLifecycle } from "./worker-lifecycle.ts";
import { attachWorkerServices } from "./worker-services.ts";

// A packaged app never honours the dev-server variable, so an environment override cannot point the window elsewhere.
const devServerUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
const devServerOrigin = devServerUrl === undefined ? undefined : new URL(devServerUrl).origin;
const rendererFile = join(import.meta.dirname, "../renderer/index.html");
// Dev only: a packaged app gets its icon from the installer (electron-builder, apps/desktop/build); `electron .` would show Electron's.
const devIconPath = app.isPackaged ? undefined : join(import.meta.dirname, "../../build/icon.png");

/** Session-wide guards: deny all permissions and cancel every request to a host that is not allowlisted. */
const lockDownSession = (): void => {
  const { defaultSession } = session;
  defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  defaultSession.setPermissionCheckHandler(() => false);
  defaultSession.setDevicePermissionHandler(() => false);
  defaultSession.webRequest.onBeforeRequest((details, callback) => {
    // Same shared policy as the worker client: static H1–H5 hosts and connected account hosts.
    const allowed = isRequestAllowed(details.url, {
      devServerOrigin,
      allowlist: sessionEgress.hosts(),
    });
    // Log the host only: never a full URL (privacy rules, AGENTS.md §5).
    if (!allowed)
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "request-blocked",
          host: new URL(details.url).host,
        }),
      );
    callback({ cancel: !allowed });
  });
};

// Redacted records only (core logger allow-list); structured JSON, same shape as the request-blocked warning.
const logger = createLogger({
  sink: {
    write: (record) =>
      console.warn(
        JSON.stringify({ level: record.level, message: record.message, ...record.fields }),
      ),
  },
});
// One vault per process: every window's worker shares its write queue, so concurrent updates never lose an entry.
let secretVault: SecretVault | undefined;
const processSecretVault = (): SecretVault => {
  secretVault ??= createSecretVault({
    vault: e2eVaultOr(safeStorage),
    file: join(app.getPath("userData"), "secrets.json"),
    platform: process.platform,
    passphraseKey: () => processStorageGate().passphraseKey(),
    logger,
  });
  return secretVault;
};

// One gate per process: every window's worker waits on the same choice, and the person is asked at most once.
let storageGate: StorageGate | undefined;
const processStorageGate = (): StorageGate => {
  const userData = app.getPath("userData");
  storageGate ??= createStorageGate({
    vault: safeStorage,
    platform: process.platform,
    directory: userData,
    databaseFile: databasePathFor(userData),
    logger,
  });
  return storageGate;
};

// Demo mode (fixture mailbox, no real account) is for dev and E2E only: a packaged app never honours it.
const demo = app.isPackaged ? undefined : demoScale(process.env.POCHIMAIL_DEMO);
const { demoEnv, workerEnv } = hostEnvironments(demo, process.env, app.getPath("userData"));

// One lifecycle per process: it owns every window's worker and model host (restart, orderly shutdown).
let workerLifecycle: WorkerLifecycle<BrowserWindow> | undefined;
const processWorkerLifecycle = (): WorkerLifecycle<BrowserWindow> => {
  workerLifecycle ??= createWorkerLifecycle({
    forkWorker: () =>
      utilityProcess.fork(join(import.meta.dirname, "worker.js"), [], {
        serviceName: "pochimail-worker",
        env: workerEnv(),
      }),
    // The model host is its own process so a model crash never takes the worker down; main restarts it.
    forkModelHost: () =>
      utilityProcess.fork(join(import.meta.dirname, "model-host.js"), [], {
        serviceName: "pochimail-model-host",
        env: demoEnv,
      }),
    createChannel: () => new MessageChannelMain(),
    attachToWorker: (worker, window) =>
      attachWorkerServices(
        {
          power: powerMonitor,
          createNotification: (content) =>
            Notification.isSupported() ? new Notification(content) : undefined,
          osLocale: localeFromLanguages(app.getPreferredSystemLanguages()),
          openScreen,
        },
        worker,
        window,
      ),
    timer: {
      set: (fn, ms) => {
        const handle = setTimeout(fn, ms);
        return () => clearTimeout(handle);
      },
    },
    secrets: processSecretVault(),
    databasePath: databasePathFor(app.getPath("userData")),
    loadKey: () => processStorageGate().key(),
    // Sign-in consent opens in the user's browser, never in an app window (ADR 0007).
    openExternal: (url) => shell.openExternal(url),
    chooseFolder: () => chooseFolder(),
    logger,
  });
  return workerLifecycle;
};

const createWindow = (): BrowserWindow => {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 720,
    minHeight: 560,
    show: false,
    ...(devIconPath !== undefined && process.platform !== "darwin" ? { icon: devIconPath } : {}),
    ...windowChromeOptions(process.platform, nativeTheme.shouldUseDarkColors ? "dark" : "light"),
    webPreferences: {
      ...webPreferences,
      preload: join(import.meta.dirname, "../preload/index.cjs"),
    },
  });
  window.once("ready-to-show", () => window.show());
  // A renderer crash screen must leave its error (message and stack, no mail data) in the app's own log.
  window.webContents.on("console-message", (details) => {
    if (details.message.includes('"event":"renderer-error"'))
      process.stderr.write(`${details.message}\n`);
  });
  processWorkerLifecycle().connect(window);
  // Packaging smoke test (M0-10): report that the renderer loaded, then quit.
  if (process.env.POCHIMAIL_SMOKE === "1")
    window.webContents.once("did-finish-load", () => {
      process.stdout.write(`smoke:window-loaded version=${app.getVersion()}\n`);
      void smokeStorage({
        vault: safeStorage,
        keyFile: process.env.POCHIMAIL_SMOKE_KEY_FILE,
        fork: () =>
          utilityProcess.fork(join(import.meta.dirname, "storage-smoke.js"), [], {
            serviceName: "pochimail-storage-smoke",
          }),
      })
        .then(() =>
          smokeRuntimes(() =>
            utilityProcess.fork(join(import.meta.dirname, "runtime-smoke.js"), [], {
              serviceName: "pochimail-runtime-smoke",
            }),
          ),
        )
        .finally(() => app.quit());
    });
  if (devServerUrl === undefined) void window.loadFile(rendererFile);
  else void window.loadURL(devServerUrl);
  return window;
};

const appUrl = (url: string): boolean => isAppUrl(url, { devServerOrigin, rendererFile });
const openExternal = (url: string): Promise<void> => shell.openExternal(url);
const chooseFolder = async (): Promise<string | null> => {
  const result = await dialog.showOpenDialog({ properties: ["openDirectory", "createDirectory"] });
  return result.canceled ? null : (result.filePaths[0] ?? null);
};
const windows = (): BrowserWindow[] => BrowserWindow.getAllWindows();

app.on("web-contents-created", (_event, contents) => hardenWebContents(contents, appUrl));
const openOrFocus = (): void => focusOrCreateWindow(windows(), createWindow);

/** A notification was clicked: show the window and tell the page which screen to open. */
const openScreen = (screen: NotificationScreen): void => {
  openOrFocus();
  const contents = windows()[0]?.webContents;
  const send = (): void => contents?.send(openScreenChannel, screen);
  if (contents?.isLoading()) contents.once("did-finish-load", send);
  else send();
};
// Before anything opens the database: a refused process starts nothing (#320).
const holdsLock = holdSingleInstanceLock(app, openOrFocus);

if (holdsLock)
  void app.whenReady().then(() => {
    nativeTheme.themeSource = "system";
    if (devIconPath !== undefined && process.platform === "darwin")
      app.dock?.setIcon(nativeImage.createFromPath(devIconPath));
    lockDownSession();
    registerOsCalls({
      ipc: ipcMain,
      openExternal,
      showItemInFolder: (path) => shell.showItemInFolder(path),
      chooseFolder,
      isAppUrl: appUrl,
      appDataDirs: () => [app.getPath("userData")],
    });
    registerStorageCalls({ ipc: ipcMain, gate: processStorageGate(), isAppUrl: appUrl });
    registerWindowChrome({ ipc: ipcMain, isAppUrl: appUrl, platform: process.platform, windows });
    startUpdates({ app, ipc: ipcMain, openExternal, isAppUrl: appUrl, windows, logger });
    createWindow();
    const locale = localeFromLanguages(app.getPreferredSystemLanguages());
    // Packaged: the images ship as extra resources next to app.asar (electron-builder.config.ts).
    const trayImages = app.isPackaged
      ? join(process.resourcesPath, "tray")
      : join(import.meta.dirname, "../../resources/tray");
    const appTray = createAppTray({
      platform: process.platform,
      imagesDir: trayImages,
      theme: nativeTheme,
      createTray: (image) => new Tray(image),
      imageFromPath: (path, template) => {
        const image = nativeImage.createFromPath(path);
        image.setTemplateImage(template);
        return image;
      },
      buildMenu: (items) => Menu.buildFromTemplate([...items]),
      labels: {
        tooltip: t("nav.brand", undefined, { locale }),
        open: t("tray.open", undefined, { locale }),
        quit: t("tray.quit", undefined, { locale }),
      },
      openApp: openOrFocus,
      quit: () => app.quit(),
    });
    // Quitting waits (briefly) for each worker to release its database, then lets the app go.
    let workersStopped = false;
    app.on("will-quit", (event) => {
      if (!workersStopped) {
        event.preventDefault();
        void processWorkerLifecycle()
          .shutdown()
          .catch(() => undefined)
          .finally(() => {
            workersStopped = true;
            app.quit();
          });
        return;
      }
      appTray.dispose();
      processStorageGate().dispose();
    });
    app.on("activate", () => {
      if (windows().length === 0) createWindow();
    });
  });

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
