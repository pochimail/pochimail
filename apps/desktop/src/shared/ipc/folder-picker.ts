import { z } from "zod";
import { folderPathSchema } from "#shared/os-calls.ts";
import type { Transport } from "./transport.ts";

type PickerTransport = Pick<Transport, "post" | "onMessage">;

const requestSchema = z.object({
  id: z.number().int().nonnegative(),
  type: z.literal("choose-folder"),
});
const responseSchema = z.object({
  id: z.number().int().nonnegative(),
  type: z.literal("choose-folder"),
  /** The folder the person picked; null when they cancelled or the dialog failed. */
  folder: z.string().nullable(),
});

/** Main side: shows the OS folder dialog when the worker asks. The worker never learns a path the person did not pick. */
export const serveFolderPicker = (
  transport: PickerTransport,
  choose: () => Promise<string | null>,
): void => {
  transport.onMessage((data) => {
    const request = requestSchema.safeParse(data);
    if (!request.success) return;
    const { id } = request.data;
    const answer = (folder: string | null): void =>
      transport.post({ id, type: "choose-folder", folder });
    choose().then(
      (folder) =>
        answer(folder !== null && folderPathSchema.safeParse(folder).success ? folder : null),
      () => answer(null),
    );
  });
};

/** A dialog waits for a person: no timeout, but a closed window answers null from main. */
export const createFolderPicker = (transport: PickerTransport): (() => Promise<string | null>) => {
  let nextId = 0;
  const pending = new Map<number, (folder: string | null) => void>();
  transport.onMessage((data) => {
    const response = responseSchema.safeParse(data);
    if (!response.success) return;
    pending.get(response.data.id)?.(response.data.folder);
    pending.delete(response.data.id);
  });
  return () =>
    new Promise<string | null>((resolve) => {
      const id = nextId++;
      pending.set(id, resolve);
      transport.post({ id, type: "choose-folder" });
    });
};
