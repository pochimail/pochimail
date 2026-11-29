import type { ReactNode } from "react";

const INLINE = /\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`|\[(.+?)\]\((.+?)\)/g;

/** Copy marks up only what the pages need: `**bold**`, `*italic*`, `` `code` `` and `[text](url)`. Everything else is plain text. */
export function Rich({ text }: { readonly text: string }): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const [, bold, italic, code, label, href] = match;
    if (bold !== undefined) out.push(<strong key={match.index}>{bold}</strong>);
    else if (italic !== undefined) out.push(<em key={match.index}>{italic}</em>);
    else if (code !== undefined) out.push(<code key={match.index}>{code}</code>);
    else
      out.push(
        <a key={match.index} href={href}>
          {label}
        </a>,
      );
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
