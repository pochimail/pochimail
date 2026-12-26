import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { Page } from "./site.ts";

export type PageContext = {
  readonly locale: UserLocale;
  readonly page: Page;
  readonly cssHref: string;
  readonly scriptHref: string;
  readonly repositoryUrl: string;
  readonly contactEmail: string;
  readonly lastUpdated: string;
  readonly released: boolean;
  readonly installers: readonly string[];
};
