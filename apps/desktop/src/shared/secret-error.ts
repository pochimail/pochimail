import { StorageError } from "@pochimail/kernel/errors";

export const SECRET_FAILURES = [
  "protection-unavailable",
  "corrupted",
  "unreachable",
  "failed",
] as const;
export type SecretFailure = (typeof SECRET_FAILURES)[number];

export class SecretStoreError extends StorageError {
  readonly reason: SecretFailure;
  constructor(reason: SecretFailure) {
    super(`Secret store: ${reason}`);
    this.reason = reason;
  }
}
