import type { UtilityProcess } from "electron";

export const smokeRuntimes = async (fork: () => UtilityProcess): Promise<void> => {
  const child = fork();
  try {
    const proof = await new Promise<unknown>((resolve) => {
      child.once("message", resolve);
      child.once("exit", (code) => resolve({ error: `runtime worker exited with ${code}` }));
    });
    process.stdout.write(`smoke:runtimes ${JSON.stringify(proof)}\n`);
  } finally {
    child.kill();
  }
};
