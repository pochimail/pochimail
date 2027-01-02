import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { isWithin } from "@pochimail/mailbox/policies/read-depth";
import type { MailCountPage, ReadSince } from "@pochimail/mailbox/ports/mail-history";
import { z } from "zod";
import { deltaSchema, deltaUrl } from "./api.ts";
import type { GraphClient } from "./client.ts";
import { linkSchema } from "./cursor.ts";
import { mailFolders } from "./folders.ts";

const stateSchema = z.object({
  folders: z.array(
    z.object({
      id: z.string(),
      next: linkSchema.nullable(),
      /** The oldest mail the walk has reached; null before its first page. */
      reached: z.string().nullable(),
    }),
  ),
  /** The mail found on or after each date asked. */
  found: z.array(z.number()),
  total: z.number(),
});
type State = z.infer<typeof stateSchema>;
type Folder = State["folders"][number];

function parsedState(page: string): State | undefined {
  try {
    return stateSchema.safeParse(JSON.parse(page)).data;
  } catch {
    return undefined;
  }
}

async function firstState(
  client: GraphClient,
  dates: number,
  signal: CancelSignal,
): AsyncResult<State, MailProviderError> {
  const folders = await mailFolders(client, signal);
  if (!folders.ok) return folders;
  const { synced, total } = folders.value;
  return ok({
    folders: synced.map((id) => ({ id, next: null, reached: null })),
    found: Array<number>(dates).fill(0),
    total,
  });
}

/** The folder whose newest mail left to walk is newest: short depths are settled first. */
const newestFirst = (a: Folder, b: Folder): number =>
  Date.parse(b.reached ?? "9999-01-01") - Date.parse(a.reached ?? "9999-01-01");

/** Walks one page of one folder and adds what it holds. */
async function walkPage(
  client: GraphClient,
  pageSize: number,
  since: readonly ReadSince[],
  state: State,
  signal: CancelSignal,
): Promise<Result<State, MailProviderError>> {
  const [folder, ...rest] = [...state.folders].sort(newestFirst);
  if (folder === undefined) return ok(state);
  const reply = await client.get({
    url: folder.next ?? deltaUrl(folder.id),
    prefer: `odata.maxpagesize=${pageSize}`,
    signal,
  });
  if (!reply.ok) return reply;
  // A folder removed meanwhile holds nothing to count.
  if (reply.value.status === 404) return ok({ ...state, folders: rest });
  const parsed = deltaSchema.safeParse(reply.value.json);
  if (!parsed.success) return err(new ProviderFailed("Unexpected Graph delta"));
  const dates = parsed.data.value.flatMap((m) => m.receivedDateTime ?? []);
  const next = linkSchema.safeParse(parsed.data["@odata.nextLink"]).data ?? null;
  const reached = dates.at(-1) ?? folder.reached;
  return ok({
    total: state.total,
    folders: next === null ? rest : [...rest, { id: folder.id, next, reached }],
    found: state.found.map(
      (found, i) => found + dates.filter((date) => isWithin(date, since[i] ?? null)).length,
    ),
  });
}

/**
 * Graph counts no filtered list, so the folders are walked for their dates, a page a call. A date
 * is counted once every walk has passed it; everything shows the folders' own totals until then.
 */
export async function countSince(
  client: GraphClient,
  { pageSize, perMinute }: { readonly pageSize: number; readonly perMinute: number },
  since: readonly ReadSince[],
  page: string | null,
  signal: CancelSignal,
): AsyncResult<MailCountPage, MailProviderError> {
  let state: State | undefined;
  if (page === null) {
    const first = await firstState(client, since.length, signal);
    if (!first.ok) return first;
    state = first.value;
  } else state = parsedState(page);
  if (state === undefined) return err(new ProviderFailed("Unexpected Graph count page"));
  const walked = await walkPage(client, pageSize, since, state, signal);
  if (!walked.ok) return walked;

  const { folders, found, total } = walked.value;
  const done = folders.length === 0;
  const passed = (date: ReadSince) =>
    date !== null && folders.every((f) => f.reached !== null && !isWithin(f.reached, date));
  return ok({
    depths: since.map((date, i) => {
      const counted = found[i] ?? 0;
      return {
        found: date === null && !done ? Math.max(counted, total) : counted,
        final: done || passed(date),
      };
    }),
    perMinute,
    next: done ? null : JSON.stringify(walked.value),
  });
}
