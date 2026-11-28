import { expect, it } from "vitest";
import { messageIdSchema } from "./schemas.ts";

// Guards: a schema that lets an id through that the constructor refuses.
it("a branded id schema accepts what the constructor accepts and refuses the rest", () => {
  expect(messageIdSchema.safeParse("m-1").success).toBe(true);
  expect(messageIdSchema.safeParse("").success).toBe(false);
});
