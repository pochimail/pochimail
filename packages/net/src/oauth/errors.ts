import { DomainError } from "@pochimail/kernel/errors";

export class SignInCancelled extends DomainError {
  constructor() {
    super("auth.sign_in_cancelled", "Sign-in cancelled");
  }
}

const INVALID_CALLBACK_REASONS = ["provider-error", "admin-approval", "missing-code"] as const;
type InvalidCallbackReason = (typeof INVALID_CALLBACK_REASONS)[number];

export class InvalidCallback extends DomainError {
  readonly reason: InvalidCallbackReason;
  /** The OAuth error code and AADSTS number only, safe to log. */
  readonly providerCode: string | undefined;

  constructor(reason: InvalidCallbackReason, providerCode?: string) {
    super("auth.invalid_callback", `Invalid sign-in callback: ${reason}`);
    this.reason = reason;
    this.providerCode = providerCode;
  }
}

export class MissingClientConfig extends DomainError {
  readonly provider: string;

  constructor(provider: string) {
    super("auth.missing_client_config", `No OAuth client id configured for ${provider}`);
    this.provider = provider;
  }
}
