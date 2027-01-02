import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { TokenRevoker } from "./oauth.ts";

/** What a person gives to get into a mailbox. */
export type SignInRequest =
  /** On the provider's own page, in the system browser. */
  | { readonly kind: "browser" }
  | {
      readonly kind: "password";
      readonly address: string;
      readonly password: string;
      /** A service picked by name, whose server is bundled. */
      readonly service?: string | undefined;
      /** A server typed by hand. */
      readonly server?: { readonly host: string; readonly port: number } | undefined;
    };

export interface SignedIn {
  readonly address: string;
  /** What the secret store keeps for the account; nothing else may hold or show it. */
  readonly credentials: string;
  readonly grantedScopes?: readonly string[];
}

export interface SignInRefusal {
  readonly reason:
    | "cancelled"
    | "not-configured"
    | "no-address"
    | "mail-access"
    | "admin-approval"
    | "provider-failed"
    | "wrong-password"
    | "unreachable"
    | "unknown";
  /** The provider's own error code, which holds nothing about the person. */
  readonly providerCode?: string | undefined;
}

/** How a provider lets a person in, and takes that access back. */
export interface MailSignIn {
  signIn(request: SignInRequest, signal: CancelSignal): AsyncResult<SignedIn, SignInRefusal>;
  /** Succeeds without doing anything where the provider offers no way to withdraw access. */
  revoke(credentials: string, signal: CancelSignal): ReturnType<TokenRevoker["revoke"]>;
}
