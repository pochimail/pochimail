import type { FetchResponse } from "@pochimail/net/egress/http-client";

/** An invented Gmail answer with the JSON body and headers a client reads. */
export const reply = (
  status: number,
  json: unknown,
  headers: Record<string, string> = {},
): FetchResponse => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  text: async () => (json === null ? "" : JSON.stringify(json)),
});

/** Gmail's partial response for `a,b/c` field selections. */
export const project = (full: Record<string, unknown>, fields: string | null) => {
  if (fields === null) return full;
  const out: Record<string, unknown> = {};
  for (const field of fields.split(",")) {
    const [top, nested] = field.split("/");
    if (top === undefined || !(top in full)) continue;
    const value = full[top];
    if (nested === undefined) out[top] = value;
    else
      out[top] = {
        ...(out[top] as object | undefined),
        [nested]: (value as Record<string, unknown>)[nested],
      };
  }
  return out;
};
