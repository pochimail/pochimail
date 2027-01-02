import type { OAuthProviderConfig } from "@pochimail/net/oauth/providers";

/** How the app's screens name a registration. */
interface Listing {
  readonly id: string;
  /** Product name, the same in every language. */
  readonly name: string;
  /** What the Connect list calls it; without one it is not listed there. */
  readonly menuName?: string;
  /** What an account is called; without one it reads as plain email. */
  readonly accountName?: string;
}

/** What the app knows about a mail provider without building its adapter; safe for every process. */
export interface ProviderDeclaration extends Listing {
  /** Every host its HTTP calls may reach. */
  readonly hosts: readonly string[];
  /** What each account may spend, for a provider reached over HTTP: see net's rate limit. */
  readonly quota?: {
    readonly capacity: number;
    readonly refillPerMinute: number;
    readonly atOnce?: number;
  };
  /** Browser sign-in; without it the account takes a password. */
  readonly oauth?: OAuthProviderConfig;
  /** Where its webmail may show a message. */
  readonly webHosts?: readonly string[];
  /** Whose page signs in, and whose account lists the access given. */
  readonly vendor?: string;
  /** Where a person removes access the app could not revoke, if there is a page for it. */
  readonly accessPage?: string;
  /** The addresses that sign in here rather than with a password. */
  readonly addresses?: RegExp;
  /** Offered only in a build that carries its client id. */
  readonly hiddenUntilConfigured?: boolean;
}

/** A named service reached through the password provider's adapter. */
export interface MailService extends Listing {
  /** Takes the account's own password rather than one made for the app. */
  readonly ownPassword?: boolean;
  /** A refused password most likely was the account's own one. */
  readonly wantsAppPassword?: boolean;
  /** Its webmail's home page: these services have no address for a single email. */
  readonly webmail?: string;
  /** The page where an app password is created; the only one the app opens for it. */
  readonly passwordPage?: string;
  /** The service may only take the part of the address before the @. */
  readonly shortUserName?: boolean;
}

/** Either of the two, as a screen reads it. */
export type Registration = Listing &
  Partial<Omit<ProviderDeclaration, keyof Listing>> &
  Partial<Omit<MailService, keyof Listing>>;
