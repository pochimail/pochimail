import type { MailService } from "#providers/declaration-types.ts";

export const gmx = { id: "gmx", name: "GMX", ownPassword: true } as const satisfies MailService;
