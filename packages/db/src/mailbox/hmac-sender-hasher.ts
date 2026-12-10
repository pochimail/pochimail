import { createHmac } from "node:crypto";
import type { SenderHasher } from "@pochimail/mailbox/ports/sender-hasher";

const KEY_DOMAIN = "pochimail:db:sender-hash:v1";

export function createSenderHasher(key: Uint8Array): SenderHasher {
  if (key.length !== 32) throw new Error("The sender hash key must be 32 bytes");
  const derived = createHmac("sha256", key).update(KEY_DOMAIN).digest();
  return {
    hash(accountId: string, address: string): string {
      return createHmac("sha256", derived)
        .update(accountId)
        .update("\u0000")
        .update(address.toLowerCase())
        .digest("hex");
    },
  };
}
