import type { SenderHasher } from "@pochimail/mailbox/ports/sender-hasher";
import type { DisplayFieldsCache } from "./display-fields-cache.ts";

export interface RepositoryContext {
  readonly cache: DisplayFieldsCache;
  readonly senderHasher: SenderHasher;
}
