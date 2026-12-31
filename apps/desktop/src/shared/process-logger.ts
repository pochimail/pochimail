import { createLogger, type Logger } from "@pochimail/logger/logger";

/** One JSON line per record, on the process's error stream. */
export const createProcessLogger = (): Logger =>
  createLogger({
    sink: {
      write: (record) =>
        console.warn(
          JSON.stringify({ level: record.level, message: record.message, ...record.fields }),
        ),
    },
  });
