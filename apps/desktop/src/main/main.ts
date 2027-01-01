import { join } from "node:path";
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
import { causeName } from "#shared/cause-name.ts";
import { demoScale } from "#shared/demo.ts";
import { type NotificationScreen, openScreenChannel } from "#shared/notifications.ts";
import { createProcessLogger } from "#shared/process-logger.ts";
import { processTimer } from "#shared/process-timer.ts";
import { separateFromRelease } from "./app-identity.ts";
import { appMenuTemplate } from "./app-menu.ts";
import { sendBackOnSwipe } from "./back-swipe.ts";
import {
  backgroundRun,
  backgroundWindowOptions,
  showBehind,
  stayBehind,
} from "./background-run.ts";
import { databasePathFor } from "./database-path.ts";
import { e2eVaultOr } from "./e2e-vault.ts";
import { finishPendingErase, restartToErase } from "./erase-local-data.ts";
import { hostEnvironments } from "./host-env.ts";
import { platformVault } from "./mac-vault.ts";
import { createEmailApps, installedMailApps } from "./open-email.ts";
import { registerOsCalls } from "./os-calls.ts";
import { createOsScope } from "./os-scope.ts";
import { isReleaseBuild } from "./release-build.ts";
import { createSecretVault, SECRETS_FILE, type SecretVault } from "./secret-vault.ts";
import { hardenWebContents, isAppUrl, lockDownSession, webPreferences } from "./security.ts";
import { setAsidePassphraseData, setAsideUnsavedKeyData } from "./set-aside.ts";
import {
  focusOrCreateWindow,
  holdSingleInstanceLock,
  isHiddenLaunch,
  onSecondLaunch,
} from "./single-instance.ts";
import { smokeOnLoad } from "./smoke-run.ts";
import { registerStorageCalls } from "./storage-calls.ts";
import { createStorageGate, type StorageGate } from "./storage-gate.ts";
import { createAppTray } from "./tray.ts";
import { startUpdates } from "./updater/start-updates.ts";
import { bridgeWindowActivityToWorker } from "./window-activity-bridge.ts";
import { registerWindowChrome, windowChromeOptions } from "./window-chrome.ts";
import { createWorkerLifecycle, type WorkerLifecycle } from "./worker-lifecycle.ts";
import { attachWorkerServices, quitIfUnused } from "./worker-services.ts";

const demo = app.isPackaged ? undefined : demoScale(process.env.POCHIMAIL_DEMO);
separateFromRelease(app, isReleaseBuild(), demo);
const devServerUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
const devServerOrigin = devServerUrl === undefined ? undefined : new URL(devServerUrl).origin;
const rendererFile = join(import.meta.dirname, "../renderer/index.html");
const devIconPath = app.isPackaged ? undefined : join(import.meta.dirname, "../../build/icon.png");

const background = backgroundRun(process.env);
if (background) stayBehind(app, process.platform);

const logger = createProcessLogger();
const keyVault = e2eVaultOr(
  platformVault({
    platform: process.platform,
    userData: app.getPath("userData"),
    appName: app.getName(),
    safeStorage,
    appendSwitch: (name) => app.commandLine.appendSwitch(name),
  }),
  process.argv,
);
let secretVault: SecretVault | undefined;
const processSecretVault = (): SecretVault => {
  secretVault ??= createSecretVault({
    vault: keyVault,
    file: join(app.getPath("userData"), SECRETS_FILE),
    platform: process.platform,
    logger,
  });
  return secretVault;
};

let storageGate: StorageGate | undefined;
const processStorageGate = (): StorageGate => {
  const userData = app.getPath("userData");
  storageGate ??= createStorageGate({
    vault: keyVault,
    platform: process.platform,
    directory: userData,
    databaseFile: databasePathFor(userData),
    // Demo data needs no key.
    keyless: demo !== undefined,
    logger,
  });
  return storageGate;
};

const { demoEnv, workerEnv } = hostEnvironments(demo, process.env, app.getPath("userData"));

const osScope = createOsScope();
let workerLifecycle: WorkerLifecycle<BrowserWindow> | undefined;
const processWorkerLifecycle = (): WorkerLifecycle<BrowserWindow> => {
  workerLifecycle ??= createWorkerLifecycle({
    forkWorker: () =>
      utilityProcess.fork(join(import.meta.dirname, "worker.js"), [], {
        serviceName: "pochimail-worker",
        env: workerEnv(),
      }),
    forkModelHost: () =>
      utilityProcess.fork(join(import.meta.dirname, "model-host.js"), [], {
        serviceName: "pochimail-model-host",
        env: demoEnv,
      }),
    createChannel: () => new MessageChannelMain(),
    attachWindow: (worker, window) => bridgeWindowActivityToWorker(window, worker),
    attachToWorker: (worker) =>
      attachWorkerServices(
        {
          power: powerMonitor,
          createNotification: (content) =>
            Notification.isSupported() ? new Notification(content) : undefined,
          osLocale: localeFromLanguages(app.getPreferredSystemLanguages()),
          openScreen,
          receiveOsScope: osScope.receive,
        },
        worker,
      ),
    timer: processTimer,
    onIdle: () => void quitIfUnused(processWorkerLifecycle(), processSecretVault(), app),
    secrets: processSecretVault(),
    databasePath: databasePathFor(app.getPath("userData")),
    appVersion: app.getVersion(),
    loadKey: () => processStorageGate().key(),
    openExternal: (url) => shell.openExternal(url),
    emailApps: createEmailApps(installedMailApps(app, (url) => shell.openExternal(url))),
    chooseFolder: () => chooseFolder(),
    logger,
  });
  return workerLifecycle;
};

const createWindow = (): BrowserWindow => {
  // The Mac bundle declares no Dock icon, so that a hidden launch never shows one.
  if (!background) void app.dock?.show();
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 720,
    minHeight: 560,
    show: false,
    ...(background ? backgroundWindowOptions(process.platform) : {}),
    ...(devIconPath !== undefined && process.platform !== "darwin" ? { icon: devIconPath } : {}),
    ...windowChromeOptions(process.platform, nativeTheme.shouldUseDarkColors ? "dark" : "light"),
    webPreferences: {
      ...webPreferences,
      preload: join(import.meta.dirname, "../preload/index.cjs"),
    },
  });
  window.once("ready-to-show", () =>
    background ? showBehind(window, process.platform) : window.show(),
  );
  sendBackOnSwipe(window, process.platform);
  window.webContents.on("console-message", (details) => {
    if (details.message.includes('"event":"renderer-error"'))
      process.stderr.write(`${details.message}\n`);
  });
  processWorkerLifecycle().connect(window);
  if (process.env.POCHIMAIL_SMOKE === "1") smokeOnLoad(app, window, keyVault);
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

const openScreen = (screen: NotificationScreen): void => {
  openOrFocus();
  const contents = windows()[0]?.webContents;
  const send = (): void => contents?.send(openScreenChannel, screen);
  if (contents?.isLoading()) contents.once("did-finish-load", send);
  else send();
};
const launch = (argv: readonly string[]): void => {
  if (isHiddenLaunch(argv)) void processWorkerLifecycle().start();
  else openOrFocus();
};
/** A hidden app with no worker would only linger: it quits. */
const startHidden = async (): Promise<void> => {
  if (!(await processWorkerLifecycle().start()) && windows().length === 0) app.quit();
};
const holdsLock = holdSingleInstanceLock(app);

if (holdsLock)
  void app.whenReady().then(async () => {
    const erased = finishPendingErase({
      app,
      dialog,
      browser: session.defaultSession,
      vault: keyVault,
      logger,
    });
    if (!(await onSecondLaunch(app, erased, launch))) return;
    keyVault.setAsideOldData?.(logger);
    await setAsideUnsavedKeyData(app.getPath("userData"), keyVault, process.platform, logger);
    setAsidePassphraseData(app.getPath("userData"), logger);
    nativeTheme.themeSource = "system";
    if (devIconPath !== undefined && process.platform === "darwin")
      app.dock?.setIcon(nativeImage.createFromPath(devIconPath));
    lockDownSession(session.defaultSession, devServerOrigin);
    registerOsCalls({
      ipc: ipcMain,
      openExternal,
      showItemInFolder: (path) => shell.showItemInFolder(path),
      chooseFolder,
      isAppUrl: appUrl,
      scope: osScope.current,
      eraseEverything: () => restartToErase(app, process.env.APPIMAGE),
    });
    registerStorageCalls({ ipc: ipcMain, gate: processStorageGate(), app, isAppUrl: appUrl });
    registerWindowChrome({ ipc: ipcMain, isAppUrl: appUrl, platform: process.platform, windows });
    startUpdates({ app, ipc: ipcMain, openExternal, isAppUrl: appUrl, windows, logger });
    const hidden = isHiddenLaunch(process.argv);
    if (!hidden) createWindow();
    const locale = localeFromLanguages(app.getPreferredSystemLanguages());
    const { platform } = process;
    const openSettings = (): void => openScreen("settings");
    const menu = { platform, locale, packaged: app.isPackaged, openSettings };
    Menu.setApplicationMenu(Menu.buildFromTemplate(appMenuTemplate(menu)));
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
    let workersStopped = false;
    app.on("will-quit", (event) => {
      if (!workersStopped) {
        event.preventDefault();
        void processWorkerLifecycle()
          .shutdown()
          .catch((cause: unknown) => {
            logger.error(`worker shutdown failed (${causeName(cause)})`);
          })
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
    if (hidden) void startHidden();
  });

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
