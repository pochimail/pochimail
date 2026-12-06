/** The types that have a section, in sidebar order (ADR 0016). Personal and Transactional are counted, with no list (ADR 0021). */
export const CLEANUP_TYPES = ["notification", "newsletter", "promotion"] as const;
export type CleanupType = (typeof CLEANUP_TYPES)[number];

export const isCleanupType = (type: string): type is CleanupType =>
  CLEANUP_TYPES.some((each) => each === type);
