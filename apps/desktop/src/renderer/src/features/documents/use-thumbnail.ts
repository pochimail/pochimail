import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../lib/query/keys.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";
import { renderThumbnail } from "./render-thumbnail.ts";

const THUMBNAIL_KEEP_MS = 10 * 60_000;

const bytesOf = (base64: string): Uint8Array =>
  Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

/** The first page of a document saved on this device as an image `width` pixels wide, or null while it is drawn, when there is none to draw, or when it could not be drawn. */
export function useThumbnail(
  preview: { readonly accountId: string; readonly id: string } | null,
  width: number,
): string | null {
  const client = useWorkerClient();
  const query = useQuery({
    queryKey: queryKeys.documentThumbnail(preview?.accountId ?? "", preview?.id ?? "", width),
    enabled: preview !== null,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: THUMBNAIL_KEEP_MS,
    queryFn: async () => {
      if (preview === null) return null;
      const read = await client.call("documents.preview", preview);
      if (read.status === "none") return null;
      return renderThumbnail(read.format, bytesOf(read.base64), width);
    },
  });
  return query.data ?? null;
}
