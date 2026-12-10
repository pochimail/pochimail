import { proveRuntimes } from "@pochimail/ai/runtime-smoke";

void proveRuntimes().then((proof) => process.parentPort.postMessage(proof));
