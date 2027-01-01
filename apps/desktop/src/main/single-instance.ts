interface SingleInstanceApp {
  requestSingleInstanceLock(): boolean;
  quit(): void;
  on(event: "second-instance", listener: (event: unknown, argv: string[]) => void): unknown;
}

/** Starts the app with no window, for a client on this computer to reach (ADR 0028). */
const HIDDEN_SWITCH = "--background";

export const isHiddenLaunch = (argv: readonly string[]): boolean => argv.includes(HIDDEN_SWITCH);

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
  onLaunch: (argv: readonly string[]) => void,
): Promise<boolean> => {
  if (!(await ready)) return false;
  app.on("second-instance", (_event, argv) => onLaunch(argv));
  return true;
};
