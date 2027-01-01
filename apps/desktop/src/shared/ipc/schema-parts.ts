import { z } from "zod";

/** A registrable domain: nothing a mail server's search could read as more than that. */
export const senderDomain = z
  .string()
  .max(253)
  .toLowerCase()
  .regex(
    /^(?=.{3,253}$)[\p{L}\p{N}_](?:[\p{L}\p{M}\p{N}_-]*[\p{L}\p{M}\p{N}_])?(?:\.[\p{L}\p{N}_](?:[\p{L}\p{M}\p{N}_-]*[\p{L}\p{M}\p{N}_])?)+$/u,
  );
export const accountId = z.string().min(1).max(200);
export const count = z.number().int().nonnegative();
