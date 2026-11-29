import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { LIMITED_USE } from "../src/policy/types.ts";
import { BASE_PATH, PAGES, pageDir, USER_LOCALES } from "../src/site.ts";

const ORIGIN = "https://example.test";
/** Plain links (not resources) may leave the site for these hosts only. */
const LINK_HOSTS = new Set(["github.com", "developers.google.com", "myaccount.google.com"]);
const SCOPES = ["gmail.readonly", "gmail.modify", "gmail.send"];

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const attributes = (html: string, tag: string, attribute: string): string[] =>
  [...html.matchAll(new RegExp(`<${tag}\\b[^>]*?\\s${attribute}\\s*=\\s*"([^"]*)"`, "gi"))].map(
    (match) => match[1] ?? "",
  );

const srcsetUrls = (html: string): string[] =>
  [...html.matchAll(/\ssrcset\s*=\s*"([^"]*)"/gi)].flatMap((match) =>
    (match[1] ?? "").split(",").map((candidate) => candidate.trim().split(/\s+/)[0] ?? ""),
  );

const cssUrls = (css: string): string[] => [
  ...[...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)].map((m) => m[1] ?? ""),
  ...[...css.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/gi)].map((m) => m[1] ?? ""),
];

const isExternal = (reference: string): boolean => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(reference);

/** The file a served path maps to: a trailing slash or a folder means its index.html. */
const fileFor = (dist: string, pathname: string): string => {
  const relative = decodeURIComponent(pathname.slice(BASE_PATH.length));
  const candidate = join(dist, relative);
  if (relative === "" || relative.endsWith("/")) return join(candidate, "index.html");
  return existsSync(candidate) && statSync(candidate).isDirectory()
    ? join(candidate, "index.html")
    : candidate;
};

/** A local reference must stay under the base path and point at a file the build wrote. */
const localProblem = (dist: string, page: string, reference: string): string | undefined => {
  if (reference.startsWith("#") || reference === "") return undefined;
  const served = new URL(reference, `${ORIGIN}${BASE_PATH}${page}`);
  if (!served.pathname.startsWith(BASE_PATH)) return `${page}: "${reference}" leaves ${BASE_PATH}`;
  return existsSync(fileFor(dist, served.pathname))
    ? undefined
    : `${page}: "${reference}" does not exist in the built site`;
};

const resourceProblems = (dist: string, page: string, references: string[]): string[] =>
  references.flatMap((reference) =>
    isExternal(reference)
      ? [`${page}: external resource "${reference}"`]
      : (localProblem(dist, page, reference) ?? []),
  );

const linkProblems = (dist: string, page: string, hrefs: string[]): string[] =>
  hrefs.flatMap((href) => {
    if (href.startsWith("mailto:")) return [];
    if (!isExternal(href)) return localProblem(dist, page, href) ?? [];
    let url: URL;
    try {
      url = new URL(href);
    } catch {
      return [`${page}: invalid link "${href}"`];
    }
    return url.protocol === "https:" && LINK_HOSTS.has(url.hostname)
      ? []
      : [`${page}: link to a host the site does not allow: "${href}"`];
  });

const textOf = (html: string): string =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");

/** What Google's review reads, in every language. */
const policyProblems = (label: string, policy: string, contactEmail: string): string[] => {
  const problems: string[] = [];
  if (!textOf(policy).includes(LIMITED_USE))
    problems.push(`${label}: the Limited Use sentence is missing or changed`);
  for (const scope of SCOPES)
    if (!textOf(policy).includes(scope)) problems.push(`${label}: scope ${scope} is not listed`);
  if (/mail\.google\.com/.test(textOf(policy)))
    problems.push(`${label}: lists a scope the app never requests`);
  if (!policy.includes(`mailto:${contactEmail}`))
    problems.push(`${label}: the contact address is missing`);
  if (!/<time dateTime="\d{4}-\d{2}-\d{2}"/i.test(policy))
    problems.push(`${label}: no last-updated date`);
  if (!/\/commits\/[^"]*policy/.test(policy))
    problems.push(`${label}: no link to the policy history`);
  return problems;
};

const pageProblems = (dist: string, page: string): string[] => {
  const html = readFileSync(join(dist, page), "utf8");
  // Resolve relative to the page's own folder: `privacy/index.html` is served at `privacy/`.
  const from = page.slice(0, -"index.html".length);
  return [
    ...(/\{(?:contactEmail|repositoryUrl|privacyUrl|historyUrl|date)\}/.test(html)
      ? [`${page}: unfilled placeholder`]
      : []),
    ...resourceProblems(dist, from, [
      ...attributes(html, "script", "src"),
      ...attributes(html, "link", "href"),
      ...attributes(html, "img", "src"),
      ...attributes(html, "source", "src"),
      ...attributes(html, "iframe", "src"),
      ...srcsetUrls(html),
    ]),
    ...linkProblems(dist, from, attributes(html, "a", "href")),
  ];
};

/** The sources must not hold a copy of the app's theme: no fonts or images, no color literals, no inline styles. */
const sourceProblems = (src: string): string[] =>
  walk(src).flatMap((file) => {
    const name = file.slice(src.length + 1);
    if (/\.(woff2?|ttf|otf|png|jpe?g|svg)$/i.test(name))
      return [`src/${name}: a copied asset belongs in packages/ui`];
    const text = readFileSync(file, "utf8");
    if (name.endsWith(".css") && /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(text))
      return [`src/${name}: a color literal; use the app's tokens`];
    if (name.endsWith(".tsx") && /\sstyle\s*=/.test(text))
      return [`src/${name}: an inline style; use utilities and the app's tokens`];
    return [];
  });

/** Everything wrong with a built site; an empty list means it can be deployed. */
export const checkSite = (
  dist: string,
  website: string = join(import.meta.dirname, ".."),
): string[] => {
  const config = JSON.parse(readFileSync(join(website, "site.config.json"), "utf8")) as {
    contactEmail: string;
  };
  const files = walk(dist).map((file) =>
    file
      .slice(dist.length + 1)
      .split("\\")
      .join("/"),
  );
  const expected = USER_LOCALES.flatMap((locale) =>
    PAGES.map((page) => `${pageDir(locale, page)}index.html`),
  );
  return [
    ...expected.filter((file) => !files.includes(file)).map((file) => `${file} is missing`),
    ...files.filter((file) => file.endsWith(".html")).flatMap((file) => pageProblems(dist, file)),
    ...files
      .filter((file) => file.endsWith(".css"))
      .flatMap((file) =>
        resourceProblems(dist, file, cssUrls(readFileSync(join(dist, file), "utf8"))),
      ),
    ...USER_LOCALES.flatMap((locale) => {
      const file = join(dist, pageDir(locale, "privacy"), "index.html");
      return existsSync(file)
        ? policyProblems(`privacy (${locale})`, readFileSync(file, "utf8"), config.contactEmail)
        : [];
    }),
    ...sourceProblems(join(website, "src")),
  ];
};

if (import.meta.main) {
  const problems = checkSite(join(import.meta.dirname, "..", "dist"));
  for (const problem of problems) console.error(`FAIL ${problem}`);
  if (problems.length > 0) process.exit(1);
  process.stdout.write("website: ok\n");
}
