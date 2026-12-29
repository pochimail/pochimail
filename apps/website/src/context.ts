import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { Page } from "./site.ts";

export type Release = {
  readonly version: string;
  readonly files: readonly { readonly name: string; readonly sha256: string }[];
};

export type PageContext = {
  readonly locale: UserLocale;
  readonly page: Page;
  readonly cssHref: string;
  readonly scriptHref: string;
  readonly repositoryUrl: string;
  readonly contactEmail: string;
  readonly lastUpdated: string;
  readonly release: Release | undefined;
  readonly installers: readonly string[];
};
