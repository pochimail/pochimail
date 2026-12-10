/** Lets waiting calls and messages run before the next piece of long work: stored-mail promises alone never give the thread back. */
export const yieldToEventLoop = (): Promise<void> =>
  new Promise<void>((resolve) => setImmediate(resolve));
