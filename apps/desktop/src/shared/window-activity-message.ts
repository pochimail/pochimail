import { z } from "zod";

const windowActivityMessage = z.object({
  type: z.literal("window-activity"),
  state: z.enum(["focused", "visible", "hidden"]),
});

export type WindowActivityMessage = z.infer<typeof windowActivityMessage>;

export const parseWindowActivityMessage = (data: unknown): WindowActivityMessage | undefined => {
  const parsed = windowActivityMessage.safeParse(data);
  return parsed.success ? parsed.data : undefined;
};
