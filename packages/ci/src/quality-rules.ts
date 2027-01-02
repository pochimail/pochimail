type RuleId =
  | "file-too-long"
  | "arbitrary-size"
  | "raw-breakpoint"
  | "raw-color"
  | "deep-relative-import"
  | "todo-without-ticket"
  | "issue-number-in-comment"
  | "empty-catch"
  | "boolean-prop"
  | "provider-name";

interface Finding {
  readonly rule: RuleId;
  readonly file: string;
  readonly count: number;
}

export interface SourceFile {
  readonly path: string;
  readonly text: string;
}

export const MAX_LINES = 300;

const isApp = (path: string) => path.startsWith("apps/");
const isMarkup = (path: string) => path.endsWith(".tsx");
const isStyles = (path: string) => /\/styles\//.test(path) || path.endsWith(".css");

const count = (text: string, pattern: RegExp) => (text.match(pattern) ?? []).length;

const PROVIDER_NAME =
  /gmail|outlook|icloud|yahoo|fastmail|gmx|hotmail|o365|msal|imap|google|microsoft|["'`]graph["'`]|\bgraph\s*:|graph(?=provider|for\b|\.microsoft)/gi;

/** Where a provider may be named: its adapter, its registration, tests and data that checks nothing. */
const MAY_NAME_PROVIDERS = [
  /^packages\/(gmail|graph|imap|testing|ci)\//,
  /^apps\/desktop\/src\/providers\//,
  /^packages\/providers\//,
  /^apps\/website\//,
  /\/(testing|e2e)\//,
  // Email domains of public mail services, model publishers, words a log may hold.
  /^packages\/(kernel\/src\/free-mail|ai\/src\/manifest|logger\/src\/field-rules)\.ts$/,
  // A protocol's socket: every network call goes through net.
  /^packages\/net\/src\/egress\/imap-connection\.ts$/,
];

/** A `boolean` field or parameter, except the states HTML and ARIA name the same way. */
const BOOLEAN_PROP =
  /(?:^|[{;,])[ \t]*(?:readonly\s+)?(?!(?:asChild|busy|checked|disabled|open|pressed)\b)\w+\??:\s*boolean\b/gm;

const RULES: Record<RuleId, (file: SourceFile) => number> = {
  "file-too-long": ({ text }) => {
    const lines = text.split("\n").length;
    return lines > MAX_LINES ? lines - MAX_LINES : 0;
  },
  "arbitrary-size": ({ path, text }) =>
    isMarkup(path)
      ? count(
          text,
          /(?<![@\w-])(?:text|font|leading|tracking|rounded|gap|size|[pm][xytrbl]?|[hw]|min-[hw]|max-[hw])-\[[\d.]+(?:px|rem|em)?\]/g,
        )
      : 0,
  "raw-breakpoint": ({ path, text }) =>
    isMarkup(path) ? count(text, /@(?:min|max)-\[\d+px\]/g) : 0,
  "boolean-prop": ({ path, text }) => (isMarkup(path) ? count(text, BOOLEAN_PROP) : 0),
  "raw-color": ({ path, text }) =>
    isStyles(path)
      ? 0
      : count(text, /["'`]#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|rgba?\(\s*\d/g),
  "deep-relative-import": ({ text }) =>
    count(text, /(?:from\s+|import\(\s*|mock\(\s*)["'](?:\.\.\/){3,}/g),
  "provider-name": ({ path, text }) =>
    MAY_NAME_PROVIDERS.some((allowed) => allowed.test(path))
      ? 0
      : count(`${path}\n${text}`, PROVIDER_NAME),
  "todo-without-ticket": ({ text }) => count(text, /\b(?:T[O]DO|F[I]XME|H[A]CK)\b(?!\(#\d+\))/g),
  "empty-catch": ({ path, text }) =>
    isApp(path)
      ? count(
          text,
          /\bcatch\s*(?:\([^)]*\)\s*)?\{\s*\}|\.catch\(\s*(?:async\s*)?\([^)]*\)\s*=>\s*(?:undefined|null|\{\s*\})\s*,?\s*\)/g,
        )
      : 0,
  "issue-number-in-comment": ({ text }) =>
    count(
      text.replace(/\b(?:T[O]DO|F[I]XME|H[A]CK)\(#\d+\)/g, ""),
      /(?:^\s*(?:\/\/|\/\*|\{\/\*|\*)|[;{}),]\s+\/\/).*?(?<![\w&])#\d+\b/gm,
    ),
};

export function findingsFor(
  files: readonly SourceFile[],
  rules: readonly RuleId[] = Object.keys(RULES) as RuleId[],
): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    for (const rule of rules) {
      const n = RULES[rule](file);
      if (n > 0) findings.push({ rule, file: file.path, count: n });
    }
  }
  return findings;
}

export type Baseline = Readonly<Record<string, number>>;

const keyOf = (f: Pick<Finding, "rule" | "file">) => `${f.rule}|${f.file}`;

/** The baseline after debt was paid: no count rises and no entry appears. */
export function lowered(findings: readonly Finding[], baseline: Baseline): Baseline {
  const now = new Map(findings.map((f) => [keyOf(f), f.count]));
  return Object.fromEntries(
    Object.entries(baseline).flatMap(([key, allowed]) => {
      const current = Math.min(now.get(key) ?? 0, allowed);
      return current > 0 ? [[key, current]] : [];
    }),
  );
}

export interface Verdict {
  readonly regressions: readonly (Finding & { readonly allowed: number })[];
  readonly improvements: readonly string[];
}

export function judge(findings: readonly Finding[], baseline: Baseline): Verdict {
  const now = new Map(findings.map((f) => [keyOf(f), f]));
  const regressions = findings
    .map((f) => ({ ...f, allowed: baseline[keyOf(f)] ?? 0 }))
    .filter((f) => f.count > f.allowed);
  const improvements = Object.entries(baseline)
    .filter(([key, allowed]) => (now.get(key)?.count ?? 0) < allowed)
    .map(([key]) => key);
  return { regressions, improvements };
}

export const README_SECTIONS = [
  "## Why this package exists",
  "## Owns",
  "## May import",
  "## Must not contain",
] as const;

export const missingReadmeSections = (readme: string | null): string[] =>
  readme === null ? [...README_SECTIONS] : README_SECTIONS.filter((h) => !readme.includes(h));

const SKILL_FILE = /^\.claude\/skills\/[^/]+\/SKILL\.md$/;

const DOC_BUDGETS: readonly (readonly [pattern: RegExp, maxWords: number])[] = [
  [/^README\.md$/, 300],
  [/^AGENTS\.md$/, 700],
  [/^CONTRIBUTING\.md$/, 350],
  [/^ARCHITECTURE\.md$/, 600],
  [/^SECURITY\.md$/, 300],
  [/^TRADEMARKS\.md$/, 400],
  [/^docs\/product\.md$/, 800],
  [/^docs\/design\.md$/, 1200],
  [/^docs\/security\.md$/, 1200],
  [/^docs\/release\.md$/, 500],
  [/^docs\/code-signing\.md$/, 150],
  [/^docs\/adr\/README\.md$/, 200],
  [/^docs\/adr\/\d{4}-[a-z0-9-]+\.md$/, 400],
  [/^docs\/design\/README\.md$/, 200],
  [/^docs\/design\/[^/]+\/README\.md$/, 120],
  [/^(apps|packages)\/[^/]+\/README\.md$/, 150],
  [/^\.github\/[^/]+\.md$/, 250],
  [/^\.github\/ISSUE_TEMPLATE\/[^/]+\.md$/, 200],
  [/^(apps|packages)\/(?:[^/]+\/)*AGENTS\.md$/, 200],
  [SKILL_FILE, 400],
];

interface DocFile {
  readonly path: string;
  readonly words: number;
}

export const countWords = (markdown: string): number =>
  markdown
    .replace(/```[\s\S]*?```/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;

export function docProblems(docs: readonly DocFile[]): string[] {
  return docs.flatMap(({ path, words }) => {
    const budget = DOC_BUDGETS.find(([pattern]) => pattern.test(path));
    if (!budget)
      return [
        `${path} is not an allowed document (add it to DOC_BUDGETS with a reason, or delete it)`,
      ];
    return words > budget[1] ? [`${path} has ${words} words (budget ${budget[1]})`] : [];
  });
}

const ROOT_DIRS = new Set([".github", "apps", "docs", "packages", "patches"]);
const MEDIA = /\.(png|jpe?g|gif|webp|mp4|webm|mov)$/i;
const MEDIA_HOMES = [
  /^apps\/desktop\/e2e\/__screenshots__\//,
  /^apps\/desktop\/build\//,
  /^apps\/desktop\/resources\//,
  /^docs\/design\//,
  /^packages\/[^/]+\/(?:src\/)?assets\//,
];
export const SKILLS_DIR = ".claude/skills";
const SCREENSHOTS_BRANCH = "PR screenshots go on the pr-screenshots branch, not in the tree";

export function strayFileProblems(trackedPaths: readonly string[]): string[] {
  const strayDirs = new Set(
    trackedPaths
      .filter((path) => path.includes("/") && !SKILL_FILE.test(path))
      .map((path) => path.slice(0, path.indexOf("/")))
      .filter((dir) => !ROOT_DIRS.has(dir)),
  );
  const strayMedia = trackedPaths.filter(
    (path) => MEDIA.test(path) && !MEDIA_HOMES.some((home) => home.test(path)),
  );
  return [
    ...[...strayDirs].map((dir) => `${dir}/ is not an allowed root folder. ${SCREENSHOTS_BRANCH}`),
    ...strayMedia.map(
      (path) => `${path} is outside the allowed media folders. ${SCREENSHOTS_BRANCH}`,
    ),
  ];
}
