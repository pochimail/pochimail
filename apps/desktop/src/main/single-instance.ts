export interface SingleInstanceApp {
  requestSingleInstanceLock(): boolean;
  quit(): void;
  on(event: "second-instance", listener: () => void): unknown;
}

export interface FocusableWindow {
  isMinimized(): boolean;
  restore(): void;
  show(): void;
  focus(): void;
}

export const focusOrCreateWindow = (
  windows: readonly FocusableWindow[],
  create: () => void,
): void => {
  const [window] = windows;
  if (window === undefined) {
    create();
    return;
  }
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
};

export const holdSingleInstanceLock = (
  app: SingleInstanceApp,
  openOrFocus: () => void,
): boolean => {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return false;
  }
  app.on("second-instance", openOrFocus);
  return true;
};
