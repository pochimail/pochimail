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

export const holdSingleInstanceLock = (app: SingleInstanceApp): boolean => {
  if (app.requestSingleInstanceLock()) return true;
  app.quit();
  return false;
};

export const onSecondLaunch = async (
  app: SingleInstanceApp,
  ready: Promise<boolean>,
  openOrFocus: () => void,
): Promise<boolean> => {
  if (!(await ready)) return false;
  app.on("second-instance", openOrFocus);
  return true;
};
