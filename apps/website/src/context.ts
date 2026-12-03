import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { Page } from "./site.ts";

/** What a page needs beyond its copy; filled once by the build. */
export type PageContext = {
  readonly locale: UserLocale;
  readonly page: Page;
  readonly cssHref: string;
  readonly repositoryUrl: string;
  readonly contactEmail: string;
  readonly lastUpdated: string;
};
