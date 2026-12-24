export function causeName(error: unknown): string {
  if (!(error instanceof Error)) return "unknown";
  const { code } = error as Error & { readonly code?: unknown };
  return typeof code === "string" ? code : error.name;
}
