import { createLogger } from "@pochimail/logger/logger";

export const silentLogger = createLogger({ sink: { write: () => {} } });
