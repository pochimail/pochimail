export type JsonSchema = Readonly<Record<string, unknown>>;

export interface Generation {
  readonly system?: string;
  readonly prompt: string;
  readonly maxTokens: number;
  readonly jsonSchema?: JsonSchema;
}

export class RequestRejected extends Error {}

export interface LoadedLlm {
  generate(generation: Generation, signal: AbortSignal): Promise<string>;
  dispose(): Promise<void>;
}

export interface LlmRuntime {
  load(modelPath: string, sequences: number): Promise<LoadedLlm>;
}
