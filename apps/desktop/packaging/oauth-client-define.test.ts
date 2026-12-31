import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { afterAll, describe, expect, it, vi } from "vitest";
import config from "#electron-vite-config";
import type { hostEnvironments } from "#main/host-env.ts";
import { oauthClientDefine } from "./oauth-client-define.ts";

const out = mkdtempSync(join(tmpdir(), "pochimail-oauth-client-"));
afterAll(() => {
  rmSync(out, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

const buildHostEnv = async (): Promise<typeof hostEnvironments> => {
  const { main } = await config({ command: "build", mode: "production" });
  await build({
    configFile: false,
    logLevel: "silent",
    define: main?.define ?? {},
    build: {
      ssr: join(import.meta.dirname, "../src/main/host-env.ts"),
      outDir: out,
      rollupOptions: { output: { entryFileNames: "host-env.mjs" } },
    },
  });
  const built = await import(/* @vite-ignore */ pathToFileURL(join(out, "host-env.mjs")).href);
  return built.hostEnvironments;
};

describe("OAuth clients in the build", () => {
  // Guards: installed apps that cannot sign in because the build dropped the id, or a developer's own client being mixed with the baked one.
  it("the built app reads the baked clients, and the runtime environment replaces each provider's", async () => {
    vi.stubEnv("POCHIMAIL_GOOGLE_CLIENT_ID", " baked-id ");
    vi.stubEnv("POCHIMAIL_GOOGLE_CLIENT_SECRET", "baked-secret");
    vi.stubEnv("POCHIMAIL_MICROSOFT_CLIENT_ID", "baked-outlook-id");
    const built = await buildHostEnv();

    expect(built(undefined, {}).workerEnv()).toEqual({
      POCHIMAIL_DEMO: "",
      POCHIMAIL_GOOGLE_CLIENT_ID: "baked-id",
      POCHIMAIL_GOOGLE_CLIENT_SECRET: "baked-secret",
      POCHIMAIL_MICROSOFT_CLIENT_ID: "baked-outlook-id",
    });
    expect(built(undefined, { POCHIMAIL_GOOGLE_CLIENT_ID: "dev-id" }).workerEnv()).toEqual({
      POCHIMAIL_DEMO: "",
      POCHIMAIL_GOOGLE_CLIENT_ID: "dev-id",
      POCHIMAIL_MICROSOFT_CLIENT_ID: "baked-outlook-id",
    });
    expect(built(undefined, { POCHIMAIL_MICROSOFT_CLIENT_ID: "dev-outlook" }).workerEnv()).toEqual({
      POCHIMAIL_DEMO: "",
      POCHIMAIL_GOOGLE_CLIENT_ID: "baked-id",
      POCHIMAIL_GOOGLE_CLIENT_SECRET: "baked-secret",
      POCHIMAIL_MICROSOFT_CLIENT_ID: "dev-outlook",
    });
  });

  // Guards: a published release that cannot connect Gmail or Outlook, or dry runs and forks blocked for lack of a client.
  it("only a tagged release build fails without both ids and the secret", () => {
    const tagged = { POCHIMAIL_RELEASE_BUILD: "1", GITHUB_REF_TYPE: "tag" };
    const client = {
      POCHIMAIL_GOOGLE_CLIENT_ID: "id",
      POCHIMAIL_GOOGLE_CLIENT_SECRET: "secret",
      POCHIMAIL_MICROSOFT_CLIENT_ID: "outlook-id",
    };
    expect(() => oauthClientDefine(tagged)).toThrow("POCHIMAIL_GOOGLE_CLIENT_ID");
    expect(() =>
      oauthClientDefine({ ...tagged, ...client, POCHIMAIL_GOOGLE_CLIENT_ID: " " }),
    ).toThrow("POCHIMAIL_GOOGLE_CLIENT_ID");
    expect(() =>
      oauthClientDefine({ ...tagged, ...client, POCHIMAIL_GOOGLE_CLIENT_SECRET: "" }),
    ).toThrow("POCHIMAIL_GOOGLE_CLIENT_SECRET");
    expect(() =>
      oauthClientDefine({ ...tagged, ...client, POCHIMAIL_MICROSOFT_CLIENT_ID: "" }),
    ).toThrow("POCHIMAIL_MICROSOFT_CLIENT_ID");
    expect(() => oauthClientDefine({ ...tagged, ...client })).not.toThrow();
    expect(() => oauthClientDefine({ ...tagged, GITHUB_REF_TYPE: "branch" })).not.toThrow();
    expect(() => oauthClientDefine({ GITHUB_REF_TYPE: "tag" })).not.toThrow();
  });
});
