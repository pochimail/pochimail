import { StorageError } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";

const MAX_PAYLOAD_BYTES = 16 * 1024;
const MAX_PAYLOAD_DEPTH = 20;
const FORBIDDEN_WORDS = new Set([
  "body",
  "html",
  "text",
  "attachment",
  "attachments",
  "subject",
  "snippet",
  "filename",
  "unsubscribe",
  "token",
  "secret",
  "password",
  "authorization",
  "cookie",
]);
const FORBIDDEN_EXACT = new Set(["from", "to", "cc", "bcc", "sender", "email", "address", "url"]);

const words = (key: string) =>
  key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/);

function forbiddenKey(value: unknown, depth = 0): boolean {
  if (value === null || typeof value !== "object") return false;
  if (depth > MAX_PAYLOAD_DEPTH) return true;
  if (Array.isArray(value)) return value.some((v) => forbiddenKey(v, depth + 1));
  return Object.entries(value).some(([key, v]) => {
    const normalized = key.toLowerCase();
    return (
      FORBIDDEN_EXACT.has(normalized) ||
      words(key).some((w) => FORBIDDEN_WORDS.has(w)) ||
      forbiddenKey(v, depth + 1)
    );
  });
}

export function guardPayload(payload: unknown): Result<string, StorageError> {
  let json: string;
  try {
    json = JSON.stringify(payload ?? null);
  } catch {
    return err(new StorageError("Payload is not JSON-serializable"));
  }
  if (Buffer.byteLength(json) > MAX_PAYLOAD_BYTES) {
    return err(
      new StorageError(`Payload exceeds ${MAX_PAYLOAD_BYTES} bytes (D11: no mail content)`),
    );
  }
  if (forbiddenKey(payload)) {
    return err(new StorageError("Payload has a key that may hold mail content (D11)"));
  }
  return ok(json);
}

export function accountIdOf(payload: unknown): string | null {
  const id =
    typeof payload === "object" && payload !== null && "accountId" in payload
      ? payload.accountId
      : undefined;
  return typeof id === "string" ? id : null;
}
