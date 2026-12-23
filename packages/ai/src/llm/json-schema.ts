import { z } from "zod";
import type { JsonSchema } from "./llm-runtime.ts";

export const toJsonSchema = (schema: z.ZodType): JsonSchema => {
  const { $schema: _draft, ...jsonSchema } = z.toJSONSchema(schema, { io: "output" });
  return jsonSchema;
};

export const carryJsonSchema = (jsonSchema: JsonSchema): z.ZodType<unknown> =>
  z
    .unknown()
    .refine((value) => value !== undefined)
    .meta(jsonSchema);
