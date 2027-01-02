// Run by hand, never bundled: times counting and reading on a real account (CONTRIBUTING.md).
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import { DomainError } from "@pochimail/kernel/errors";
import { type Prompt, TARGETS } from "#providers/measure/connect.ts";
import { report } from "#providers/measure/report.ts";

const say = (line: string) => process.stdout.write(`${line}\n`);

async function askOn(question: string, output: NodeJS.WritableStream): Promise<string> {
  const reader = createInterface({ input: process.stdin, output, terminal: true });
  // Written once the terminal no longer echoes, so a pasted secret never shows.
  process.stdout.write(question);
  const answer = await reader.question("");
  reader.close();
  return answer.trim();
}

const silent = new Writable({ write: (_chunk, _encoding, done) => done() });

const prompt: Prompt = {
  say,
  ask: (question) => askOn(question, process.stdout),
  askSecret: async (question) => {
    const secret = await askOn(question, silent);
    say("");
    return secret;
  },
};

async function main(name: string | undefined): Promise<boolean> {
  const connect = name === undefined ? undefined : TARGETS[name];
  if (connect === undefined) {
    say(`usage: measure ${Object.keys(TARGETS).join("|")}`);
    return false;
  }
  const { signal } = new AbortController();
  try {
    const target = await connect(prompt, signal);
    return await report(target, { say, now: () => new Date(), sleep, signal });
  } catch (cause) {
    // A message may quote what a server said, so only the code is printed.
    say(`stopped: ${cause instanceof DomainError ? cause.code : "could not sign in"}`);
    return false;
  }
}

process.exitCode = (await main(process.argv[2])) ? 0 : 1;
