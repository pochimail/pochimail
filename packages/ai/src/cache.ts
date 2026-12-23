import { createHash } from "node:crypto";
import type {
  AiError,
  Classification,
  Classifier,
} from "@pochimail/classification/ports/classifier";
import { ok, type Result } from "@pochimail/kernel/result";

export const DEFAULT_CACHE_ENTRIES = 50_000;

type Answer = Omit<Classification, "messageId">;

interface Content {
  readonly from: string;
  readonly subject: string;
  readonly snippet: string;
  readonly hasListUnsubscribe: boolean;
}

const contentHash = (m: Content): string =>
  createHash("sha256")
    .update(JSON.stringify([m.from, m.subject, m.snippet, m.hasListUnsubscribe]))
    .digest("hex");

export interface CachingClassifier extends Classifier {
  clear(): void;
}

export const createCachingClassifier = (
  inner: Classifier,
  maxEntries: number = DEFAULT_CACHE_ENTRIES,
): CachingClassifier => {
  const answers = new Map<string, Answer>();
  const inFlight = new Map<string, Promise<Result<Answer | undefined, AiError>>>();
  let epoch = 0;
  const remember = (key: string, answer: Answer): void => {
    answers.delete(key);
    answers.set(key, answer);
    for (const oldest of answers.keys()) {
      if (answers.size <= maxEntries) break;
      answers.delete(oldest);
    }
  };

  return {
    clear: () => {
      answers.clear();
      inFlight.clear();
      epoch += 1;
    },
    async classify(messages, signal) {
      const keys = messages.map(contentHash);
      const known = new Map<string, Answer>();
      const pending = new Map<string, Promise<Result<Answer | undefined, AiError>>>();
      const missing = new Map<string, (typeof messages)[number]>();
      messages.forEach((message, i) => {
        const key = keys[i] as string;
        const hit = answers.get(key);
        const shared = inFlight.get(key);
        if (hit) known.set(key, hit);
        else if (shared) pending.set(key, shared);
        else if (!missing.has(key)) missing.set(key, message);
      });

      if (missing.size > 0) {
        const startedIn = epoch;
        const run = inner.classify([...missing.values()], signal);
        for (const [key, message] of missing) {
          const answer = run.then((done): Result<Answer | undefined, AiError> => {
            if (!done.ok) return done;
            const found = done.value.find((c) => c.messageId === message.id);
            if (!found) return ok(undefined);
            const { messageId: _messageId, ...rest } = found;
            if (epoch === startedIn) remember(key, rest);
            return ok(rest);
          });
          const settled = answer.finally(() => {
            if (inFlight.get(key) === settled) inFlight.delete(key);
          });
          settled.catch(() => {});
          inFlight.set(key, settled);
          pending.set(key, settled);
        }
      }

      for (const [key, promise] of pending) {
        const done = await promise;
        if (!done.ok) return done;
        if (done.value) known.set(key, done.value);
      }

      return ok(
        messages.flatMap((message, i): Classification[] => {
          const answer = known.get(keys[i] as string);
          return answer ? [{ ...answer, messageId: message.id }] : [];
        }),
      );
    },
  };
};
