import { spawn } from "node:child_process";

const SECURITY = "/usr/bin/security";
const ACCOUNT = "database-key";
const NOT_FOUND = 44;
const KEY_HEX = /^[0-9a-f]{64}$/;

export type ToolRun = (
  args: readonly string[],
  input?: string,
) => Promise<{ code: number | null; stdout: string }>;

/** Carries the operation and exit code only: the tool's input and output hold the key. */
class KeyToolError extends Error {
  constructor(operation: "find" | "add" | "delete", code: number | null) {
    super(`keychain ${operation} failed (exit ${code ?? "none"})`);
    this.name = "KeyToolError";
  }
}

const runSecurity: ToolRun = (args, input) =>
  new Promise((resolve) => {
    const child = spawn(SECURITY, args, { stdio: ["pipe", "pipe", "ignore"] });
    let stdout = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.on("error", () => resolve({ code: null, stdout: "" }));
    child.stdin.on("error", () => resolve({ code: null, stdout: "" }));
    child.on("close", (code) => resolve({ code, stdout }));
    child.stdin.end(input);
  });

/**
 * One generic password kept by Apple's `security` tool. The tool, not this app, is what macOS
 * trusts, so an ad-hoc signed update reads it without asking.
 */
export const createKeyTool = (service: string, run: ToolRun = runSecurity) => {
  const item = ["-s", service, "-a", ACCOUNT];
  return {
    find: async (): Promise<Buffer | undefined> => {
      const { code, stdout } = await run(["find-generic-password", ...item, "-w"]);
      if (code === NOT_FOUND) return undefined;
      const hex = stdout.trim();
      if (code !== 0 || !KEY_HEX.test(hex)) throw new KeyToolError("find", code);
      return Buffer.from(hex, "hex");
    },
    // Never `-U`: an existing key is never overwritten. The key goes on stdin, not in argv.
    add: async (key: Buffer): Promise<void> => {
      const command = `add-generic-password -a "${ACCOUNT}" -s "${service}" -w ${key.toString("hex")}\n`;
      const { code } = await run(["-i"], command);
      if (code !== 0) throw new KeyToolError("add", code);
    },
    remove: async (): Promise<void> => {
      const { code } = await run(["delete-generic-password", ...item]);
      if (code !== 0 && code !== NOT_FOUND) throw new KeyToolError("delete", code);
    },
  };
};

export type KeyTool = ReturnType<typeof createKeyTool>;
