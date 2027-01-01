const { app, BrowserWindow } = require("electron");

const windows = [];
app.disableHardwareAcceleration();
if (process.platform === "darwin") app.setActivationPolicy("accessory");
app.commandLine.appendSwitch("force-device-scale-factor", "1");
app.whenReady().then(() => {
  const window = new BrowserWindow({
    show: false,
    width: 1200,
    height: 630,
    webPreferences: { offscreen: true },
  });
  windows.push(window);
  return window.loadURL("about:blank");
});
