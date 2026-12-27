import { expect, it } from "vitest";
import { createKeyTool, type ToolRun } from "./mac-key-tool.ts";

const HEX = "5a".repeat(32);
const answering = (code: number | null, stdout = "") => {
  const calls: { args: readonly string[]; input: string | undefined }[] = [];
  const run: ToolRun = async (args, input) => {
    calls.push({ args, input });
    return { code, stdout };
  };
  return { calls, tool: createKeyTool("Test Data Key", run) };
};

// Guards: the key in argv, where any process lists it, or an existing key overwritten.
it("adds over stdin and never updates", async () => {
  const { calls, tool } = answering(0);
  await tool.add(Buffer.from(HEX, "hex"));
  expect(calls[0]?.args).toEqual(["-i"]);
  expect(calls[0]?.input).toContain(HEX);
  expect(calls[0]?.input).not.toContain("-U");
});

// Guards: a refused or locked keychain read as "no key yet", which would create another.
it("tells a missing item from a failed read", async () => {
  expect(await answering(44).tool.find()).toBeUndefined();
  await expect(answering(51).tool.find()).rejects.toThrow("keychain find failed (exit 51)");
  expect((await answering(0, `${HEX}\n`).tool.find())?.toString("hex")).toBe(HEX);
  await expect(answering(44).tool.remove()).resolves.toBeUndefined();
});

// Guards: key material carried into a log line by an error from the tool.
it("never puts the tool's input or output in an error", async () => {
  const failures = [
    answering(1, HEX).tool.find(),
    answering(0, `${HEX}ff`).tool.find(),
    answering(null, HEX).tool.find(),
    answering(45, HEX).tool.add(Buffer.from(HEX, "hex")),
    answering(1, HEX).tool.remove(),
  ];
  for (const failure of failures) {
    const error = await failure.then(
      () => {
        throw new Error("expected a failure");
      },
      (cause: Error) => cause,
    );
    expect(`${error.message} ${error.stack} ${JSON.stringify(error)}`).not.toContain("5a5a");
  }
});
