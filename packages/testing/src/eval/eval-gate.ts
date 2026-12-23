import { readFileSync, writeFileSync } from "node:fs";
import type { EmailType } from "@pochimail/classification/model/email-type";
import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { describe, expect, it } from "vitest";
import { generateMailbox, type MailboxScale } from "../fixture-mailbox/generator.ts";
import { compareToBaseline, DEFAULT_TOLERANCE, describeRegressions } from "./compare.ts";
import { degradeClassifier } from "./degraded-classifier.ts";
import { runEval } from "./harness.ts";
import { evalReportSchema } from "./report.ts";
import {
  describeSlowdown,
  emailsPerMinute,
  slowClassifier,
  throughputBaselineSchema,
} from "./throughput.ts";

const SEED = 20261117;
const env = (name: string) => process.env[name] || undefined;
const scale = env("EVAL_SCALE") ?? "small";
const baselinePath = env("EVAL_BASELINE");

describe(`eval gate (${scale})`, () => {
  it("matches the committed baseline within tolerance", async () => {
    if (scale !== "small" && scale !== "full") throw new Error("EVAL_SCALE is small or full");
    if (!baselinePath) throw new Error("EVAL_BASELINE is required");
    const mailbox = generateMailbox({
      seed: SEED,
      scale: scale as MailboxScale,
      hardCases: true,
    });
    const labels = new Map<string, EmailType>(
      mailbox.labels.messages.map((l) => [l.messageId, l.category]),
    );
    const truth = createGroundTruthClassifier(labels);
    const degraded = env("EVAL_DEGRADE") ? degradeClassifier(truth) : truth;
    const slowdown = Number(env("EVAL_SLOWDOWN") ?? 0);
    const started = performance.now();
    const report = await runEval({
      classifier: slowdown > 0 ? slowClassifier(degraded, slowdown) : degraded,
      mailbox,
    });
    const speed = emailsPerMinute(report.fixture.messages, performance.now() - started);
    const json = `${JSON.stringify(report, null, 2)}\n`;
    const reportPath = env("EVAL_REPORT");
    if (reportPath) writeFileSync(reportPath, json);
    for (const [group, rows] of [
      ["category", report.categories],
      ["signal", report.signals],
      ["suspicious", { suspicious: report.suspicious }],
    ] as const)
      for (const [name, m] of Object.entries(rows))
        console.log(
          `${group} ${name}: precision ${m.precision} recall ${m.recall} support ${m.support}`,
        );

    if (env("EVAL_UPDATE_BASELINE")) {
      writeFileSync(baselinePath, json);
      return;
    }
    const baseline = evalReportSchema.parse(JSON.parse(readFileSync(baselinePath, "utf8")));
    const comparison = compareToBaseline(
      report,
      baseline,
      Number(env("EVAL_TOLERANCE") ?? DEFAULT_TOLERANCE),
    );
    expect(describeRegressions(comparison), "eval regression against baseline").toEqual([]);

    const floors = throughputBaselineSchema.parse(
      JSON.parse(readFileSync("eval/throughput.json", "utf8")),
    );
    const tier = env("EVAL_TIER") ?? "T0";
    console.log(`throughput ${tier}: ${speed} emails/min`);
    if (tier !== "T0" && tier !== "T1" && tier !== "T2")
      throw new Error("EVAL_TIER is T0, T1 or T2");
    expect(describeSlowdown(floors, tier, speed), "throughput below the stored floor").toEqual([]);
  });
});
