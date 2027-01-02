import { expect, it } from "vitest";
import {
  countWords,
  docProblems,
  findingsFor,
  judge,
  lowered,
  MAX_LINES,
  missingReadmeSections,
  README_SECTIONS,
  strayFileProblems,
} from "./quality-rules.ts";

const rules = (path: string, text: string) => findingsFor([{ path, text }]).map((f) => f.rule);

// Guards: a 600-line god file (like the old sqlite-core.ts) slipping in unnoticed.
it("flags a file longer than the line budget", () => {
  expect(rules("a.ts", "x\n".repeat(MAX_LINES + 5))).toContain("file-too-long");
});

// Guards: hand-typed sizes that drift from the type scale.
it("flags arbitrary Tailwind sizes in markup but not named scale steps", () => {
  expect(rules("a.tsx", `<p className="text-[15px] font-[450]" />`)).toEqual(["arbitrary-size"]);
  expect(rules("a.tsx", `<p className="text-body font-display" />`)).toEqual([]);
});

// Guards: 559 vs 560 breakpoint drift.
it("flags raw container breakpoints", () => {
  expect(rules("a.tsx", `<div className="@max-[560px]:hidden" />`)).toContain("raw-breakpoint");
});

// Guards: a component that branches on a flag its parent could have composed.
it("flags a boolean prop in markup, not a state HTML names or a callback argument", () => {
  const found = (text: string, path = "a.tsx") => rules(path, text).includes("boolean-prop");
  expect(found("  readonly compact?: boolean;")).toBe(true);
  expect(found("function A({ a }: { a: string; inline: boolean }) {}")).toBe(true);
  expect(found("  disabled: boolean;\n  readonly asChild?: boolean;")).toBe(false);
  expect(found("  onPick: (sure: boolean) => void;")).toBe(false);
  expect(found("  compact: boolean;", "a.ts")).toBe(false);
});

// Guards: colors that skip the light/dark tokens.
it("flags color literals outside the styles folder only", () => {
  expect(rules("src/a.tsx", `<div style={{ color: "#15171A" }} />`)).toContain("raw-color");
  expect(rules("src/styles/theme.ts", `const c = "#15171A";`)).toEqual([]);
});

// Guards: imports that break when a folder moves.
it("flags relative imports that climb three levels or more", () => {
  const climb = (levels: number) => `import { x } from "${"../".repeat(levels)}shared/x.ts";`;
  expect(rules("a.ts", climb(3))).toContain("deep-relative-import");
  expect(rules("a.ts", climb(1))).toEqual([]);
  expect(rules("a.ts", `vi.mock("${"../".repeat(3)}x.ts");`)).toContain("deep-relative-import");
});

// Guards: ownerless TODOs.
it("requires a GitHub issue number on TODOs", () => {
  expect(rules("a.ts", "// TODO fix later")).toContain("todo-without-ticket");
  expect(rules("a.ts", "// TODO(M4-15): internal id")).toContain("todo-without-ticket");
  expect(rules("a.ts", "// TODO(#123): wire View summary")).toEqual([]);
  expect(rules("a.ts", "// FIXME(#45): review targets")).toEqual([]);
});

// Guards: comments that send the reader to the tracker instead of saying it.
it("flags an issue number in a comment, not in a to-do marker or a string", () => {
  const found = (text: string) => rules("a.ts", text).includes("issue-number-in-comment");
  expect(found("// see issue (#123)")).toBe(true);
  expect(found(`const a = 1; ${"//"} since #9`)).toBe(true);
  expect(found("/**\n * Fixed in #45.\n */")).toBe(true);
  expect(found("// TODO(#123): wire View summary")).toBe(false);
  expect(found(`const channel = "#123";`)).toBe(false);
});

// Guards: an app error that disappears without a trace.
it("flags a catch that drops the error, in apps only", () => {
  const found = (text: string, path = "apps/a.ts") => rules(path, text).includes("empty-catch");
  expect(found("try { run(); } catch {}")).toBe(true);
  expect(found("try { run(); } catch (error) {\n}")).toBe(true);
  expect(found("run().catch(() => undefined);")).toBe(true);
  expect(found("run().catch((error) => {});")).toBe(true);
  expect(found("run().catch((error) => log(error));")).toBe(false);
  expect(found("run().catch(() => undefined);", "packages/a.ts")).toBe(false);
});

// Guards: the ratchet letting debt grow, or staying loose after debt shrank.
it("fails above the baseline and asks to tighten it below", () => {
  const f = [{ rule: "raw-color" as const, file: "a.tsx", count: 3 }];
  expect(judge(f, { "raw-color|a.tsx": 2 }).regressions).toHaveLength(1);
  expect(judge(f, { "raw-color|a.tsx": 5 }).improvements).toEqual(["raw-color|a.tsx"]);
  expect(judge([], { "raw-color|a.tsx": 1 }).improvements).toHaveLength(1);
});

// Guards: a provider check written outside the adapters.
it("flags a provider name outside adapters, registration and tests", () => {
  const found = (path: string, text: string) => rules(path, text).includes("provider-name");
  expect(found("apps/a.ts", `if (account.provider === "gmail") {}`)).toBe(true);
  expect(found("packages/ui/src/a.ts", "const isOutlook = true;")).toBe(true);
  expect(found("apps/a.ts", `const kind = "graph";`)).toBe(true);
  expect(found("apps/a.ts", "const adapters = { graph: build };")).toBe(true);
  expect(found("apps/desktop/src/icloud-help.ts", "export const help = 1;")).toBe(true);
  expect(found("apps/a.ts", "drawGraph(graph);")).toBe(false);
  expect(found("packages/gmail/src/a.ts", `const id = "gmail";`)).toBe(false);
  expect(found("apps/desktop/src/providers/yahoo/brand.ts", `const id = "yahoo";`)).toBe(false);
  expect(found("packages/kernel/src/free-mail.ts", `"gmail.com"`)).toBe(false);
});

// Guards: the baseline update raising a count, which would silence a new finding.
it("only ever lowers the baseline", () => {
  const f = [
    { rule: "provider-name" as const, file: "a.ts", count: 3 },
    { rule: "provider-name" as const, file: "new.ts", count: 1 },
  ];
  const baseline = { "provider-name|a.ts": 2, "provider-name|gone.ts": 4 };
  expect(lowered(f, baseline)).toEqual({ "provider-name|a.ts": 2 });
});

// Guards: a package nobody can justify (like the placeholder `package-info.ts` packages).
it("requires every README section, and all of them when the README is missing", () => {
  expect(missingReadmeSections(null)).toEqual([...README_SECTIONS]);
  expect(missingReadmeSections(README_SECTIONS.join("\n"))).toEqual([]);
  expect(missingReadmeSections("## Why this package exists\n")).toHaveLength(3);
});

// Guards: documentation sprawl (a second brief, a status log, a 4,000-word ADR).
it("allows only listed documents, within their word budget", () => {
  expect(docProblems([{ path: "AGENTS.md", words: 500 }])).toEqual([]);
  expect(docProblems([{ path: "AGENTS.md", words: 900 }])).toHaveLength(1);
  expect(docProblems([{ path: "docs/status.md", words: 10 }])).toHaveLength(1);
  expect(docProblems([{ path: "docs/adr/0012-delete-to-trash.md", words: 300 }])).toEqual([]);
  expect(docProblems([{ path: "apps/desktop/src/renderer/AGENTS.md", words: 120 }])).toEqual([]);
  expect(docProblems([{ path: "packages/AGENTS.md", words: 120 }])).toEqual([]);
  expect(docProblems([{ path: "packages/mailbox/README.md", words: 120 }])).toEqual([]);
  expect(docProblems([{ path: "CLAUDE.md", words: 1 }])).toHaveLength(1);
  expect(docProblems([{ path: ".claude/skills/verify/SKILL.md", words: 400 }])).toEqual([]);
  expect(docProblems([{ path: ".claude/skills/verify/SKILL.md", words: 401 }])).toHaveLength(1);
  expect(docProblems([{ path: ".claude/skills/verify/notes.md", words: 1 }])).toHaveLength(1);
});

// Guards: code samples inflating the count.
it("does not count fenced code as words", () => {
  expect(countWords("one two\n```sh\npnpm install && pnpm check\n```\nthree")).toBe(3);
});

// Guards: PR review screenshots merged into the tree (like 513-documents-v5/shots/).
it("allows media and root folders only in their listed places", () => {
  expect(strayFileProblems(["513-documents-v5/shots/after.png"])).toHaveLength(2);
  expect(strayFileProblems(["apps/desktop/after.png"])[0]).toContain("pr-screenshots branch");
  expect(
    strayFileProblems([
      "AGENTS.md",
      "apps/desktop/e2e/__screenshots__/screens.e2e.ts/overview.png",
      "apps/desktop/build/icons/512x512.png",
      "packages/ui/src/assets/brand/web/icon.png",
      "docs/design/screens/v5/overview.png",
    ]),
  ).toEqual([]);
});

// Guards: the skills allowance turning into a home for other tool files.
it("allows skills under .claude and nothing else there", () => {
  expect(strayFileProblems([".claude/skills/verify/SKILL.md"])).toEqual([]);
  expect(strayFileProblems([".claude/settings.json"])).toHaveLength(1);
  expect(strayFileProblems([".claude/skills/verify/run.sh"])).toHaveLength(1);
});
