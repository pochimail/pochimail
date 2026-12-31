import type { OAuthProviderConfig } from "@pochimail/net/oauth/providers";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";

/** What the app knows about a mail provider without building its adapter; safe for every process. */
export interface ProviderDeclaration {
  /** Stored with each account. */
  readonly id: string;
  /** How the app's screens and requests name the way in. */
  readonly kind: "google" | "microsoft" | "imap";
  /** What an account is called; without one, its service or address names it. */
  readonly name?: string;
  /** Every host its HTTP calls may reach. */
  readonly hosts: readonly string[];
  /** Request units each account may spend, for a provider reached over HTTP. */
  readonly quota?: { readonly capacity: number; readonly refillPerMinute: number };
  /** Browser sign-in; without it the account takes a password. */
  readonly oauth?: OAuthProviderConfig;
  /** Where its webmail may show a message. */
  readonly webHosts?: readonly string[];
}

/** A named service reached through another provider's adapter. */
export interface MailService {
  /** What an account of this service is called wherever it shows. */
  readonly name: string;
  /** What the password field is called, where the service has its own word. */
  readonly label?: MessageKey;
  /** What a refused password says. */
  readonly refused: MessageKey;
  /** Its webmail's home page: these services have no address for a single email. */
  readonly webmail?: string;
  /** The page where an app password is created; the only one the app opens for it. */
  readonly passwordPage?: string;
  /** The service may only take the part of the address before the @. */
  readonly shortUserName?: boolean;
}
