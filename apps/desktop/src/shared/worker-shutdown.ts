import { z } from "zod";

export const databaseClosedSchema = z.object({ type: z.literal("database-closed") });
export const DATABASE_CLOSED: z.infer<typeof databaseClosedSchema> = { type: "database-closed" };
