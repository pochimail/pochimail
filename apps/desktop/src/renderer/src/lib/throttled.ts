export function throttled(run: () => void, everyMs: number) {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const now = () => {
    clearTimeout(timer);
    timer = undefined;
    last = Date.now();
    run();
  };
  return {
    now,
    request: () => {
      const wait = everyMs - (Date.now() - last);
      if (wait <= 0) now();
      else timer ??= setTimeout(now, wait);
    },
    cancel: () => clearTimeout(timer),
  };
}
