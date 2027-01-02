import { type DomainError, ProviderFailed } from "@pochimail/kernel/errors";
import type { Logger } from "@pochimail/logger/logger";
import { causeName } from "#shared/cause-name.ts";

export const logScanFailure = (logger: Logger, error: DomainError): void => {
  logger.error(`scan failed (${causeName(error.cause ?? error)})`, {
    operation: "scan",
    code: error.code,
    status: error instanceof ProviderFailed ? error.status : undefined,
  });
};
