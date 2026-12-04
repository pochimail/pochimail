interface Counted {
  readonly count: number;
  readonly saved: number;
}

/** How many documents are not saved yet, over the kinds: what "Save all" will save. */
export const unsavedOf = (kinds: readonly Counted[]): number =>
  kinds.reduce((total, kind) => total + (kind.count - kind.saved), 0);

/** Whether any kind has a document, so an empty library shows its empty state. */
export const hasDocuments = (kinds: readonly Counted[]): boolean =>
  kinds.some((kind) => kind.count > 0);
