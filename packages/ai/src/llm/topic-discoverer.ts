import type { ClassifiableMessage } from "@pochimail/classification/model/message-facts";
import { TOPIC_NAME_MAX } from "@pochimail/classification/model/topic";
import type { JsonLlmProvider } from "@pochimail/classification/ports/json-llm";
import type {
  TopicDiscoverer,
  TopicProposal,
} from "@pochimail/classification/ports/topic-discoverer";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { z } from "zod";

/** The languages of the app (en, fr, ja): topic names are written in the user's. */
const TOPIC_LANGUAGES = { en: "English", fr: "French", ja: "Japanese" } as const;
export type TopicLanguage = keyof typeof TOPIC_LANGUAGES;

/** Emails per prompt, so one request fits the 2048-token context. */
const CHUNK = 25;
const SNIPPET_CHARS = 80;

const answerSchema = z.object({
  topics: z.array(z.object({ name: z.string(), emails: z.array(z.int().min(1)) })).max(20),
});

const systemPrompt = (language: string): string =>
  `You group a user's emails into topics: a topic is a subject, project, service or interest that several emails share (for example "Travel", "Taxes", "Garden club").
Write every topic name in ${language}, at most ${TOPIC_NAME_MAX} characters, as a short noun phrase.
If an email belongs to one of the Known topics, use that exact name. Create a new topic only when at least two emails share it. An email may have no topic.
Answer {"topics":[{"name":"...","emails":[1,2]}]} where emails are the numbers shown. Answer with JSON only.`;

const prompt = (known: readonly string[], chunk: readonly ClassifiableMessage[]): string =>
  `Known topics: ${known.join("; ") || "none"}\n\nEmails:\n${chunk
    .map(
      (m, i) => `${i + 1}. From: ${m.from} | ${m.subject} | ${m.snippet.slice(0, SNIPPET_CHARS)}`,
    )
    .join("\n")}`;

type Answered = z.infer<typeof answerSchema>["topics"];

/** Files the numbered emails of `chunk` under each named topic; a number outside the chunk is dropped. */
function addTopics(
  byName: Map<string, Set<MessageId>>,
  chunk: readonly ClassifiableMessage[],
  topics: Answered,
) {
  for (const topic of topics) {
    const ids = topic.emails.flatMap((n) => chunk[n - 1]?.id ?? []);
    if (ids.length > 0)
      byName.set(topic.name, new Set([...(byName.get(topic.name) ?? []), ...ids]));
  }
}

/**
 * Finds topics with the local model. The prompt carries the known topics' names, so a second scan
 * reuses them instead of inventing new ones; messages are read in id order, so the same mailbox
 * is always asked the same way. An answer that does not match the schema counts as no topic for
 * that batch: nothing is guessed. Emails and answers stay in memory (ADR 0014).
 */
export function createTopicDiscoverer(
  llm: JsonLlmProvider,
  language: TopicLanguage,
): TopicDiscoverer {
  return {
    async discover(messages, known, signal) {
      const sorted = [...messages].sort((a, b) => (a.id < b.id ? -1 : 1));
      const byName = new Map<string, Set<MessageId>>();
      for (let i = 0; i < sorted.length; i += CHUNK) {
        const chunk = sorted.slice(i, i + CHUNK);
        const answered = await llm.completeJson(
          {
            system: systemPrompt(TOPIC_LANGUAGES[language]),
            prompt: prompt(
              known.map((t) => t.name),
              chunk,
            ),
            maxTokens: 400,
            schema: answerSchema,
          },
          signal,
        );
        if (!answered.ok) {
          if (answered.error.code === "ai.invalid_output") continue;
          return err(answered.error);
        }
        addTopics(byName, chunk, answered.value.topics);
      }
      return ok(
        [...byName]
          .map(([name, ids]): TopicProposal => ({ name, messageIds: [...ids].sort() }))
          .sort((a, b) => (a.name < b.name ? -1 : 1)),
      );
    },
  };
}
