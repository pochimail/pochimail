import type { AsyncResult } from "./common.ts";
import type { StorageError } from "./errors.ts";
import type { EventEnvelope } from "./event.ts";

export interface EventSink {
  append(events: readonly EventEnvelope[]): AsyncResult<void, StorageError>;
}
