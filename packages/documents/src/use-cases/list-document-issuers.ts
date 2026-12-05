import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { DocumentKind } from "../model/document-kind.ts";
import type { AttachmentCatalog, CatalogIssuer, CatalogYear } from "../ports/attachment-catalog.ts";

/** Issuers read per page; the screen asks again with `nextOffset` for the rest. */
export const ISSUER_PAGE_SIZE = 25;

export interface IssuerPage {
  readonly years: readonly CatalogYear[];
  /** The year the issuers are of: the one asked for, else the newest with documents; null without documents. */
  readonly year: string | null;
  readonly issuers: readonly CatalogIssuer[];
  /** Where the next page starts, or null at the end. */
  readonly nextOffset: number | null;
}

/** The issuers of one kind in one year with their months: stored counts only, one page at a time. */
export class ListDocumentIssuers {
  constructor(
    private readonly deps: { readonly catalog: Pick<AttachmentCatalog, "years" | "issuers"> },
  ) {}

  async execute(
    ws: WorkspaceId,
    query: {
      readonly accountIds: readonly AccountId[];
      readonly kind: DocumentKind;
      readonly year?: string | undefined;
    },
    request: { readonly offset: number },
  ): AsyncResult<IssuerPage, StorageError> {
    const years = await this.deps.catalog.years(ws, query.accountIds, query.kind);
    if (!years.ok) return years;
    const year = query.year ?? years.value[0]?.year ?? null;
    if (year === null) return ok({ years: years.value, year, issuers: [], nextOffset: null });
    const found = await this.deps.catalog.issuers(
      ws,
      { accountIds: query.accountIds, kind: query.kind, year },
      { offset: request.offset, limit: ISSUER_PAGE_SIZE },
    );
    if (!found.ok) return found;
    return ok({
      years: years.value,
      year,
      issuers: found.value,
      nextOffset: found.value.length < ISSUER_PAGE_SIZE ? null : request.offset + ISSUER_PAGE_SIZE,
    });
  }
}
