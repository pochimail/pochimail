import type { Classifier } from "@pochimail/classification/ports/classifier";
import {
  createFakeEmbedder,
  createFakeLlmProvider,
} from "@pochimail/classification/testing/fake-ai";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { generateMailbox } from "@pochimail/testing/fixture-mailbox/generator";
import { DEMO_SEED, type DemoScale } from "#shared/demo.ts";
import type { ModelHostEngine } from "./serve.ts";

export const createFixtureEngine = (
  scale: DemoScale,
): ModelHostEngine & { readonly classifier: Classifier } => {
  const mailbox = generateMailbox({ seed: DEMO_SEED, scale });
  const labels = new Map(mailbox.labels.messages.map((l) => [l.messageId, l.category] as const));
  return {
    classifier: createGroundTruthClassifier(labels),
    llm: createFakeLlmProvider(),
    embedder: createFakeEmbedder(),
  };
};
