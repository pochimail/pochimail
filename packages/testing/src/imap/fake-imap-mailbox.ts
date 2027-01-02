import type { FakeImapMessage } from "./fake-imap-replies.ts";

export interface FakeImapFolder {
  readonly use: string | undefined;
  uidNext: number;
  messages: FakeImapMessage[];
}

/** Whether a UID is in a sequence set, read once for the thousands of messages tried against it. */
export function inSet(set: string, highest: number): (uid: number) => boolean {
  const single = new Set<number>();
  const ranges: (readonly [number, number])[] = [];
  for (const range of set.split(",")) {
    const [from = 0, to = from] = range.split(":").map((n) => (n === "*" ? highest : Number(n)));
    if (from === to) single.add(from);
    else ranges.push([Math.min(from, to), Math.max(from, to)]);
  }
  return (uid) => single.has(uid) || ranges.some(([from, to]) => uid >= from && uid <= to);
}

/** Splits the SINCE and BEFORE days off a search: the server compares days, not instants. */
export function datedSearch(asked: string) {
  const days = [...asked.matchAll(/(SINCE|BEFORE) "?(\d{1,2}-\w{3}-\d{4})"?/g)].map(
    ([, side, day]) => ({ side, at: Date.parse(`${day?.replaceAll("-", " ")} UTC`) }),
  );
  return {
    criteria: asked.replace(/ ?(SINCE|BEFORE) "?[\w-]+"?/g, "").trim(),
    dated: (received: string) => {
      const on = Date.parse(received.slice(0, 10));
      return days.every(({ side, at }) => (side === "SINCE" ? on >= at : on < at));
    },
  };
}

/** Quoted or bare arguments, as far as the tests' folder names need. */
export const words = (line: string): string[] =>
  [...line.matchAll(/"((?:[^"\\]|\\.)*)"|(\S+)/g)].map((match) => match[1] ?? match[2] ?? "");

export const newFolder = (use?: string): FakeImapFolder => ({ use, uidNext: 1, messages: [] });

export function append(folder: FakeImapFolder, message: FakeImapMessage) {
  folder.messages.push({ ...message, flags: new Set(message.flags), uid: folder.uidNext++ });
}

const selected = (folder: FakeImapFolder, set: string) => {
  const chosen = inSet(set, folder.uidNext - 1);
  return folder.messages.filter((m) => chosen(m.uid));
};

/** Removes what `matches` and returns the untagged EXPUNGE lines a server sends for it. */
function remove(folder: FakeImapFolder, matches: (message: FakeImapMessage) => boolean): string[] {
  const lines: string[] = [];
  folder.messages = folder.messages.filter((message, index) => {
    if (!matches(message)) return true;
    lines.push(`* ${index + 1 - lines.length} EXPUNGE`);
    return false;
  });
  return lines;
}

/** MOVE and COPY with their UIDPLUS answer; `undefined` when the destination does not exist. */
export function transfer(
  source: FakeImapFolder,
  set: string,
  destination: FakeImapFolder | undefined,
  move: boolean,
  uidValidity: number,
): { untagged: string[]; copied: string } | undefined {
  if (!destination) return undefined;
  const chosen = selected(source, set);
  const first = destination.uidNext;
  for (const message of chosen) append(destination, message);
  const from = chosen.map((m) => m.uid).join(",");
  const to = chosen.map((_, index) => first + index).join(",");
  return {
    untagged: move ? remove(source, (message) => chosen.includes(message)) : [],
    copied: chosen.length > 0 ? `[COPYUID ${uidValidity} ${from} ${to}] ` : "",
  };
}

export function store(folder: FakeImapFolder, set: string, operation: string, flags: string[]) {
  for (const message of selected(folder, set))
    for (const flag of flags) {
      if (operation.startsWith("-")) message.flags.delete(flag);
      else message.flags.add(flag);
    }
}

/** EXPUNGE removes every message flagged `\Deleted`; UID EXPUNGE only those in the set. */
export function expunge(folder: FakeImapFolder, set: string): string[] {
  const chosen = set === "" ? folder.messages : selected(folder, set);
  return remove(folder, (message) => message.flags.has("\\Deleted") && chosen.includes(message));
}
