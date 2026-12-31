import type { MailService } from "#providers/declaration-types.ts";

export const fastmail = { id: "fastmail", name: "Fastmail" } as const satisfies MailService;
