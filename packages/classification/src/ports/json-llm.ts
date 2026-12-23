import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { z } from "zod";
import type { AiInvalidOutput } from "../errors.ts";
import type { AiError, LlmProvider, LlmRequest } from "./classifier.ts";

export type JsonLlmError = AiError | AiInvalidOutput;

export interface JsonLlmRequest<T> extends LlmRequest {
  readonly schema: z.ZodType<T>;
}

export interface JsonLlmProvider extends LlmProvider {
  completeJson<T>(request: JsonLlmRequest<T>, signal: CancelSignal): AsyncResult<T, JsonLlmError>;
}
