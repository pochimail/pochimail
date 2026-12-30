import type { IncomingMessage } from "@pochimail/mailbox/model/message";

export interface FakeImapFile {
  readonly name: string;
  readonly mimeType: string;
  readonly bytes: Uint8Array;
  /** A picture shown in the text, not attached to it. */
  readonly isInline?: boolean;
}

export interface FakeImapMessage {
  uid: number;
  modseq: number;
  readonly flags: Set<string>;
  readonly source: IncomingMessage;
  readonly text?: string;
  readonly html?: string;
  readonly fromName?: string;
  /** The BODYSTRUCTURE to answer instead of one built from `text` and `html`; `null` sends none. */
  readonly structure?: string | null;
  /** Attached after the text, as parts 2 and up. */
  readonly files?: FakeImapFile[];
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

const internalDate = (iso: string): string => {
  const at = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(at.getUTCDate())}-${MONTHS[at.getUTCMonth()]}-${at.getUTCFullYear()} ${two(at.getUTCHours())}:${two(at.getUTCMinutes())}:${two(at.getUTCSeconds())} +0000`;
};

const address = (value: string, name?: string): string => {
  const [local, domain] = value.split("@");
  return `(${name === undefined ? "NIL" : `"${name}"`} NIL "${local}" "${domain}")`;
};

const envelope = ({ source, fromName }: FakeImapMessage): string => {
  const from = `(${address(source.from, fromName)})`;
  const to = `(${source.to.map((value) => address(value)).join("")})`;
  return `(NIL "${source.subject}" ${from} ${from} ${from} ${to} NIL NIL NIL "<${source.id}>")`;
};

const textStructure = (subtype: string, content: string): string =>
  `("TEXT" "${subtype}" ("CHARSET" "utf-8") NIL NIL "7BIT" ${content.length} 1)`;

const literal = (content: string): string => `{${Buffer.byteLength(content)}}\r\n${content}`;

const base64 = (file: FakeImapFile): string => Buffer.from(file.bytes).toString("base64");

function fileStructure(file: FakeImapFile): string {
  const [type, subtype] = file.mimeType.toUpperCase().split("/");
  const id = file.isInline ? `"<${file.name}>"` : "NIL";
  const disposition = file.isInline ? "INLINE" : "ATTACHMENT";
  return `("${type}" "${subtype}" ("NAME" "${file.name}") ${id} NIL "BASE64" ${base64(file).length} NIL ("${disposition}" ("FILENAME" "${file.name}")))`;
}

function section(message: FakeImapMessage, name: string): string {
  const { source, text, html, files } = message;
  const file = files?.[Number.parseInt(name, 10) - 2];
  if (file)
    return name.endsWith("MIME")
      ? `Content-Type: ${file.mimeType}\r\nContent-Transfer-Encoding: base64\r\n\r\n`
      : base64(file);
  if (name.startsWith("HEADER.FIELDS")) {
    const unsubscribe = source.hasListUnsubscribe
      ? "List-Unsubscribe: <https://lists.example.com/u>\r\n"
      : "";
    const oneClick = source.hasOneClickUnsubscribe
      ? "List-Unsubscribe-Post: List-Unsubscribe=One-Click\r\n"
      : "";
    return `References:\r\n <${source.threadId}>\r\n${unsubscribe}${oneClick}\r\n`;
  }
  if (name === "HEADER") return "Content-Type: text/plain; charset=utf-8\r\n\r\n";
  if (name.endsWith("MIME")) {
    const subtype = name === "1.MIME" && text !== undefined ? "plain" : "html";
    return `Content-Type: text/${subtype}; charset=utf-8\r\n\r\n`;
  }
  if (name === "2") return html ?? "";
  return text ?? html ?? "";
}

function structure({ text, html, files }: FakeImapMessage): string {
  if (files)
    return `(${textStructure("PLAIN", text ?? "")}${files.map(fileStructure).join("")} "MIXED")`;
  if (text !== undefined && html !== undefined)
    return `(${textStructure("PLAIN", text)}${textStructure("HTML", html)} "ALTERNATIVE")`;
  return html === undefined ? textStructure("PLAIN", text ?? "") : textStructure("HTML", html);
}

/** The untagged FETCH line for the items a client asked for. */
export function fetchReply(message: FakeImapMessage, sequence: number, items: string): string {
  const parts = [`UID ${message.uid}`];
  const asked = (item: string) => new RegExp(`(^|[ (])${item}($|[ )])`).test(items);
  if (asked("FLAGS")) parts.push(`FLAGS (${[...message.flags].join(" ")})`);
  if (asked("INTERNALDATE"))
    parts.push(`INTERNALDATE "${internalDate(message.source.receivedAt)}"`);
  if (asked("RFC822\\.SIZE")) parts.push(`RFC822.SIZE ${message.source.size ?? 100}`);
  if (asked("ENVELOPE")) parts.push(`ENVELOPE ${envelope(message)}`);
  if (asked("BODYSTRUCTURE") && message.structure !== null)
    parts.push(`BODYSTRUCTURE ${message.structure ?? structure(message)}`);
  for (const [, name = "", start] of items.matchAll(/BODY\.PEEK\[([^\]]*)\](?:<(\d+)\.\d+>)?/g)) {
    const origin = start === undefined ? "" : `<${start}>`;
    const content = section(message, name.toUpperCase()).slice(Number(start ?? 0));
    parts.push(`BODY[${name}]${origin} ${literal(content)}`);
  }
  return `* ${sequence} FETCH (${parts.join(" ")})`;
}
