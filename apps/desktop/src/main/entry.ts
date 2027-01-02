import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { app } from "electron";
import { demoScale } from "#shared/demo.ts";
import { separateFromRelease } from "./app-identity.ts";
import { isReleaseBuild } from "./release-build.ts";

// One executable, two programs: the app, or with `--cli` a client of the running app (ADR 0028).
const at = process.argv.indexOf("--cli");

if (at === -1) await import("./main.ts");
else {
  const demo = app.isPackaged ? undefined : demoScale(process.env.POCHIMAIL_DEMO);
  separateFromRelease(app, isReleaseBuild(), demo);
  const profile = app.getPath("userData");
  // The client must not write Chromium's files over the running app's, its key included.
  const own = join(profile, "cli-client");
  mkdirSync(own, { recursive: true });
  app.setPath("userData", own);
  // Chromium's own errors would sit among a command's output.
  app.commandLine.appendSwitch("log-level", "3");
  // Never awaited: Electron is not ready while the entry module is still being evaluated.
  void Promise.all([
    import("#cli/run.ts"),
    import("#cli/connect.ts"),
    import("#cli/prompt.ts"),
  ]).then(
    async ([
      { runCli },
      { connectToApp, hasDesktopSession, startHidden },
      { createAsk, terminalInput },
    ]) => {
      const written: Promise<void>[] = [];
      const write = (stream: NodeJS.WriteStream) => (text: string) =>
        void written.push(new Promise((done) => stream.write(`${text}\n`, () => done())));
      const code = await runCli(process.argv.slice(at + 1), {
        connect: () =>
          connectToApp({
            profile,
            version: app.getVersion(),
            canStart: hasDesktopSession(process.env, process.platform),
            start: () =>
              // An AppImage's own executable lives in a mount that is gone after quitting.
              startHidden(
                process.env.APPIMAGE ?? process.execPath,
                process.argv.slice(1, at),
                process.platform,
              ),
          }),
        out: write(process.stdout),
        fail: write(process.stderr),
        person: {
          ask: createAsk(
            () => terminalInput(process.platform, process.env, process.stdin),
            process.stderr,
          ),
          say: write(process.stderr),
          onInterrupt: (stop) => {
            process.once("SIGINT", stop);
            return () => void process.off("SIGINT", stop);
          },
        },
      });
      await Promise.all(written);
      app.exit(code);
    },
  );
}
