import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { OAUTH_CONFIGS } from "@pochimail/providers/registry";

// Every sign-in's client id variable is in the same file, so one missing is enough to load it.
const clientIds = OAUTH_CONFIGS.map((config) => config.clientIdEnv);
if (clientIds.some((name) => !process.env[name])) {
  const git = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
    encoding: "utf8",
  });
  const envFile = git.status === 0 ? join(dirname(git.stdout.trim()), ".env") : undefined;
  if (envFile && existsSync(envFile)) process.loadEnvFile(envFile);
}

const dev = spawnSync(
  process.execPath,
  ["node_modules/electron-vite/bin/electron-vite.js", "dev"],
  {
    stdio: "inherit",
  },
);
process.exit(dev.status ?? 1);
