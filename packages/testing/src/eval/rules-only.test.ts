import { createRulesClassifier } from "@pochimail/classification/rules/rules-classifier";
import { describe, expect, it } from "vitest";
import { generateMailbox } from "../fixture-mailbox/generator.ts";
import { runEval } from "./harness.ts";

const mailbox = generateMailbox({ seed: 20261117, scale: "small", hardCases: true });

describe("rules-only eval", () => {
  it("what rules decide is precise per type; recall is reported, not gated (guards rules mislabelling mail)", async () => {
    const report = await runEval({ classifier: createRulesClassifier(), mailbox });
    for (const [type, m] of Object.entries(report.categories)) {
      if (m.truePositives + m.falsePositives > 0)
        expect(m.precision, type).toBeGreaterThanOrEqual(0.9);
    }
  });
});
