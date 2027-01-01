import type { MailService } from "./declaration-types.ts";

export const gmx = { id: "gmx", name: "GMX", ownPassword: true } as const satisfies MailService;
