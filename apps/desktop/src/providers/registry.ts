import type { ImapProviderId } from "@pochimail/imap/presets";
import { gmail } from "#providers/gmail/declaration.ts";
import { graph } from "#providers/graph/declaration.ts";
import { icloud } from "#providers/icloud/declaration.ts";
import { imap } from "#providers/imap/declaration.ts";
import { yahoo } from "#providers/yahoo/declaration.ts";
import type { MailService, ProviderDeclaration } from "./declaration-types.ts";

export { gmail, graph, imap };

export const PROVIDERS: readonly ProviderDeclaration[] = [gmail, graph, imap];

export const isRegistered = (id: string): boolean => PROVIDERS.some((entry) => entry.id === id);

export const declarationOf = (id: string): ProviderDeclaration => {
  const found = PROVIDERS.find((entry) => entry.id === id);
  if (found === undefined) throw new Error("No registration for this mail provider");
  return found;
};

export const MAIL_HOSTS: readonly string[] = PROVIDERS.flatMap((entry) => entry.hosts);

export const OAUTH_CONFIGS = PROVIDERS.flatMap((entry) => entry.oauth ?? []);

/** The services the app knows by name; an account of any other reads as plain email. */
export const MAIL_SERVICES: Record<"icloud" | "yahoo", MailService> &
  Partial<Record<ImapProviderId, MailService>> = { icloud, yahoo };
