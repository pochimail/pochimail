import type { ProviderDeclaration } from "#providers/declaration-types.ts";

// The server is each account's own, reached over a socket rather than HTTP.
export const imap = {
  id: "imap",
  name: "IMAP",
  menuName: "IMAP",
  hosts: [],
} as const satisfies ProviderDeclaration;
