import { existsSync } from "node:fs";
import { join } from "node:path";
import { withMountedDmg } from "./dmg.ts";
import { builtAssets, releaseOsOf } from "./release-assets.ts";
import { recordedSigningMode } from "./signing-mode.ts";
import { verifySignature } from "./verify-signature.ts";

const releaseDir = join(import.meta.dirname, "..", "release");
const os = releaseOsOf(process.platform);
const assets = builtAssets(os, process.arch);
const missing = assets.filter((name) => !existsSync(join(releaseDir, name)));
if (missing.length > 0) throw new Error(`Missing release artifacts: ${missing.join(", ")}`);
console.log(`artifacts: ${assets.join(", ")}`);

const mode = os === "linux" ? "unsigned" : recordedSigningMode(releaseDir, os, process.env);
const [installer] = assets;
if (installer === undefined) throw new Error(`No ${os} installer for ${process.arch}`);
const installerPath = join(releaseDir, installer);
if (os === "mac") await withMountedDmg(installerPath, (app) => verifySignature(os, mode, app));
else verifySignature(os, mode, installerPath);
