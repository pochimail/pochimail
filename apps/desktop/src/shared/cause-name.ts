import { DomainError } from "@pochimail/kernel/errors";

export const causeFields = (error: unknown) =>
  error instanceof DomainError ? { code: error.code } : undefined;

export function causeName(error: unknown): string {
  if (!(error instanceof Error)) return "unknown";
  const { code } = error as Error & { readonly code?: unknown };
  return typeof code === "string" ? code : error.name;
}
