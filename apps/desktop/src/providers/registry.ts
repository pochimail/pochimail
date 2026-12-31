import { fastmail } from "#providers/fastmail/declaration.ts";
import { gmail } from "#providers/gmail/declaration.ts";
import { gmx } from "#providers/gmx/declaration.ts";
import { graph } from "#providers/graph/declaration.ts";
import { icloud } from "#providers/icloud/declaration.ts";
import { imap } from "#providers/imap/declaration.ts";
import { yahoo } from "#providers/yahoo/declaration.ts";
import type { MailService, ProviderDeclaration, Registration } from "./declaration-types.ts";

export { gmail, graph, imap };

/** The adapters; an account is stored with one of these ids. */
export const PROVIDERS: readonly ProviderDeclaration[] = [gmail, graph, imap];

/** The services reached through the password provider's adapter. */
export const SERVICES: readonly MailService[] = [yahoo, icloud, fastmail, gmx];

/** Every name the app knows, in the order the Connect list shows them. */
export const REGISTRATIONS: readonly Registration[] = [
  gmail,
  graph,
  yahoo,
  icloud,
  imap,
  fastmail,
  gmx,
];

/** Reaches a server the user types in; the services with a password go through it too. */
export const ANY_SERVER: ProviderDeclaration = imap;

export const isRegistered = (id: string): boolean => PROVIDERS.some((entry) => entry.id === id);

export const declarationOf = (id: string): ProviderDeclaration => {
  const found = PROVIDERS.find((entry) => entry.id === id);
  if (found === undefined) throw new Error("No registration for this mail provider");
  return found;
};

export const registrationOf = (id: string): Registration => {
  const found = REGISTRATIONS.find((entry) => entry.id === id);
  if (found === undefined) throw new Error("No registration for this mail provider");
  return found;
};

export const serviceNamed = (id: string | undefined): MailService | undefined =>
  SERVICES.find((entry) => entry.id === id);

/** What the Connect list offers in this build. */
export const offered = (isConfigured: (id: string) => boolean): string[] =>
  REGISTRATIONS.filter(
    (entry) =>
      entry.menuName !== undefined && (!entry.hiddenUntilConfigured || isConfigured(entry.id)),
  ).map((entry) => entry.id);

export const MAIL_HOSTS: readonly string[] = PROVIDERS.flatMap((entry) => entry.hosts);

export const OAUTH_CONFIGS = PROVIDERS.flatMap((entry) => entry.oauth ?? []);
