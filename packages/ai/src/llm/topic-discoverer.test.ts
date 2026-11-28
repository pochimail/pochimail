// Guards: topic names in the wrong language, a second scan that invents new topics, and a bad model answer stored as topics.
import { createFakeLlmProvider } from "@pochimail/classification/testing/fake-ai";
import { createInMemoryClassification } from "@pochimail/classification/testing/in-memory-classification";
import { live, WS_A } from "@pochimail/classification/testing/samples";
import { DiscoverTopics } from "@pochimail/classification/use-cases/discover-topics";
import type { IdGenerator } from "@pochimail/kernel/id-generator";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { createTopicDiscoverer, type TopicLanguage } from "./topic-discoverer.ts";

const ids = [1, 2, 3, 4].map((n) => `msg-${n}` as MessageId);
const NAMES: Record<TopicLanguage, string> = { en: "Travel", fr: "Voyages", ja: "旅行" };

async function scan(language: TopicLanguage, ...replies: string[]) {
  const c = createInMemoryClassification();
  await c.seed({
    1: { message: { subject: "Flight" } },
    2: { message: { subject: "Hotel" } },
    3: { message: { subject: "Newsletter" } },
    4: { message: { subject: "Offer" } },
  });
  const llm = createFakeLlmProvider();
  llm.reply(...replies);
  let n = 0;
  const generator: IdGenerator = { next: (prefix) => `${prefix}_${++n}` };
  const discover = () =>
    new DiscoverTopics({
      uow: c.uow,
      discoverer: createTopicDiscoverer(llm, language),
      ids: generator,
    }).execute({ workspaceId: WS_A, messageIds: ids }, live());
  return { c, llm, discover };
}

describe("createTopicDiscoverer", () => {
  it.each(Object.keys(NAMES) as TopicLanguage[])(
    "names follow the user's language (%s) and a second scan reuses the topic",
    async (language) => {
      const answer = `{"topics":[{"name":"${NAMES[language]}","emails":[1,2]}]}`;
      const { c, llm, discover } = await scan(language, answer, answer);
      const first = unwrap(await discover());
      const second = unwrap(await discover());
      expect(first.topics.map((t) => t.name)).toEqual([NAMES[language]]);
      expect(second).toEqual(first);
      expect(unwrap(await c.uow.reads.topics.list(WS_A))).toHaveLength(1);
      expect(llm.prompts()[0]).toContain("Known topics: none");
      expect(llm.prompts()[1]).toContain(`Known topics: ${NAMES[language]}`);
    },
  );

  it("an answer outside the schema or naming an unknown email files nothing", async () => {
    const { c, discover } = await scan("en", "not json");
    expect(unwrap(await discover()).topics).toEqual([]);
    expect(c.topicAssignments()).toEqual({});
    const { c: d, discover: again } = await scan(
      "en",
      '{"topics":[{"name":"Travel","emails":[9]}]}',
    );
    expect(unwrap(await again()).assigned).toBe(0);
    expect(d.topicAssignments()).toEqual({});
  });
});
