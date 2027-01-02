import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import type { Person } from "./command.ts";

/** Where answers are typed, if somebody is there to type them. On Windows the shell reads them too. */
export const terminalInput = (
  platform: NodeJS.Platform,
  stdin: NodeJS.ReadStream,
): NodeJS.ReadableStream | undefined => (platform !== "win32" && stdin.isTTY ? stdin : undefined);

export const createAsk =
  (input: () => NodeJS.ReadableStream | undefined, output: NodeJS.WritableStream): Person["ask"] =>
  (question, options) => {
    const source = input();
    if (source === undefined) return Promise.resolve(undefined);
    const hidden = options?.hidden === true;
    // A hidden answer is echoed into nothing.
    const unseen = new Writable({ write: (_chunk, _encoding, done) => done() });
    const line = createInterface({
      input: source,
      output: hidden ? unseen : output,
      terminal: true,
    });
    if (hidden) output.write(question);
    return new Promise((resolve) => {
      line.once("close", () => {
        if (hidden) output.write("\n");
        resolve(undefined);
      });
      line.question(hidden ? "" : question, (typed) => {
        resolve(typed);
        line.close();
      });
    });
  };
