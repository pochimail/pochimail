import { DomainError } from "@pochimail/kernel/errors";

export class SignInCancelled extends DomainError {
  constructor() {
    super("auth.sign_in_cancelled", "Sign-in cancelled");
  }
}

export const INVALID_CALLBACK_REASONS = ["provider-error", "missing-code"] as const;
export type InvalidCallbackReason = (typeof INVALID_CALLBACK_REASONS)[number];

export class InvalidCallback extends DomainError {
  readonly reason: InvalidCallbackReason;

  constructor(reason: InvalidCallbackReason) {
    super("auth.invalid_callback", `Invalid sign-in callback: ${reason}`);
    this.reason = reason;
  }
}

export class MissingClientConfig extends DomainError {
  readonly provider: string;

  constructor(provider: string) {
    super("auth.missing_client_config", `No OAuth client id configured for ${provider}`);
    this.provider = provider;
  }
}
