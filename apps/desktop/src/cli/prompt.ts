import { openSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { ReadStream } from "node:tty";
import type { Person } from "./command.ts";

/** Set by `pochi.cmd`: without it the Windows shell reads what is typed, passwords included. */
export const WINDOWS_SHIM = "POCHIMAIL_CLI_SHIM";

/** Where answers are typed, if somebody is there to type them. */
export const terminalInput = (
  platform: NodeJS.Platform,
  env: Readonly<Record<string, string | undefined>>,
  stdin: NodeJS.ReadStream,
): NodeJS.ReadableStream | undefined => {
  if (platform !== "win32") return stdin.isTTY ? stdin : undefined;
  if (env[WINDOWS_SHIM] === undefined) return undefined;
  try {
    return new ReadStream(openSync("\\\\.\\CONIN$", "r+"));
  } catch {
    // No console, as in a scheduled task.
    return undefined;
  }
};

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
