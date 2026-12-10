import type { JsonSchema } from "./llm-runtime.ts";

export const parseJsonOutput = (text: string, jsonSchema: JsonSchema): unknown => {
  const trimmed = text.trimStart();
  const restored =
    jsonSchema.type === "object" && !trimmed.startsWith("{") ? `{${trimmed}` : trimmed;
  try {
    return JSON.parse(restored);
  } catch {
    return undefined;
  }
};
