import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { PageContext } from "./context.ts";
import { t } from "./i18n.ts";
import { policyEn } from "./policy/en.ts";
import { policyFr } from "./policy/fr.ts";
import { policyJa } from "./policy/ja.ts";
import type { Block, Policy } from "./policy/types.ts";
import { Rich } from "./rich.tsx";
import { Still, Wall } from "./scenes.tsx";
import { Shell } from "./shell.tsx";

const policies: Readonly<Record<UserLocale, Policy>> = { en: policyEn, fr: policyFr, ja: policyJa };

const HISTORY_PATH = "commits/main/apps/website/src/policy";

function BlockView({
  block,
  fill,
}: {
  readonly block: Block;
  readonly fill: (text: string) => string;
}) {
  if ("p" in block)
    return (
      <p className="mt-3">
        <Rich text={fill(block.p)} />
      </p>
    );
  if ("ul" in block)
    return (
      <ul className="mt-3 list-disc space-y-2 pl-5">
        {block.ul.map((item) => (
          <li key={item}>
            <Rich text={fill(item)} />
          </li>
        ))}
      </ul>
    );
  if ("quote" in block)
    return (
      <blockquote className="mt-3 border-l-2 border-border pl-4">
        <p>
          <Rich text={fill(block.quote)} />
        </p>
      </blockquote>
    );
  const { head, rows } = block.table;
  return (
    <section
      className="mt-3 overflow-x-auto focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={head.join(", ")}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a region that scrolls has to take focus to be scrolled by keyboard.
      tabIndex={0}
    >
      <table className="w-full border-collapse text-left text-ui">
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col" className="border-b border-border px-3 py-2 font-medium">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="align-top">
              <th scope="row" className="border-b border-border px-3 py-2 font-normal">
                <Rich text={row[0]} />
              </th>
              <td className="border-b border-border px-3 py-2">{row[1]}</td>
              <td className="border-b border-border px-3 py-2">{row[2]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Privacy({ ctx }: { readonly ctx: PageContext }) {
  const { locale } = ctx;
  const fill = (text: string) => text.replaceAll("{contactEmail}", ctx.contactEmail);
  const [before = "", after = ""] = t(locale, "privacy.updated").split("{date}");
  return (
    <Shell
      ctx={ctx}
      title={t(locale, "meta.privacy.title")}
      description={t(locale, "meta.privacy.description")}
    >
      <Wall>
        <div className="hero">
          <h1>{t(locale, "privacy.title")}</h1>
          <p>
            {before}
            <time dateTime={ctx.lastUpdated}>{ctx.lastUpdated}</time>
            {after}{" "}
            <Rich
              text={t(locale, "privacy.history", {
                historyUrl: `${ctx.repositoryUrl}/${HISTORY_PATH}`,
              })}
            />
          </p>
        </div>
        <Still job="documents" />
      </Wall>
      <div className="prose">
        {policies[locale].map((section) => (
          <section key={section.id} aria-labelledby={section.id} className="mt-8">
            <h2 id={section.id} className="font-display text-title-sm font-medium leading-heading">
              {section.title}
            </h2>
            {section.blocks.map((block) => (
              <BlockView key={JSON.stringify(block).slice(0, 80)} block={block} fill={fill} />
            ))}
          </section>
        ))}
      </div>
    </Shell>
  );
}
