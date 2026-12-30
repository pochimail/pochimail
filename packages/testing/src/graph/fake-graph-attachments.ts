import type { FetchResponse } from "@pochimail/net/egress/http-client";
import { reply } from "../fake-gmail-reply.ts";

export interface FakeGraphAttachment {
  readonly name: string;
  readonly mimeType: string;
  readonly bytes?: Uint8Array;
  readonly isInline?: boolean;
  readonly kind?: "file" | "item" | "reference";
}

/** `$select` as Graph applies it: the id always comes back. */
export const select = (item: object, fields: string | null): object =>
  fields === null
    ? item
    : Object.fromEntries(
        Object.entries(item).filter(([key]) => key === "id" || fields.split(",").includes(key)),
      );

const render = (file: FakeGraphAttachment, index: number) => ({
  "@odata.type": `#microsoft.graph.${file.kind ?? "file"}Attachment`,
  id: `att-${index}`,
  name: file.name,
  contentType: file.mimeType,
  size: file.bytes?.length ?? 0,
  isInline: file.isInline ?? false,
  ...(file.bytes === undefined ? {} : { contentBytes: Buffer.from(file.bytes).toString("base64") }),
});

/** One message's attachments as Microsoft Graph documents them: the list, or one by id. */
export function fakeAttachments(
  files: readonly FakeGraphAttachment[],
  id: string | undefined,
  url: URL,
  pageSize = 100,
): FetchResponse {
  const all = files.map(render);
  if (id !== undefined) {
    const found = all.find((file) => file.id === id);
    return found === undefined
      ? reply(404, { error: { code: "ErrorItemNotFound" } })
      : reply(200, found);
  }
  const start = Number(url.searchParams.get("$skip") ?? 0);
  const end = start + pageSize;
  const next = new URL(url);
  next.searchParams.set("$skip", String(end));
  const fields = url.searchParams.get("$select");
  return reply(200, {
    value: all
      .slice(start, end)
      .map((file) => ({ "@odata.type": file["@odata.type"], ...select(file, fields) })),
    ...(end < all.length ? { "@odata.nextLink": next.toString() } : {}),
  });
}
