import { expect, it } from "vitest";
import { createFolderPicker, serveFolderPicker } from "./folder-picker.ts";

const connected = () => {
  let serve: (data: unknown) => void = () => undefined;
  let receive: (data: unknown) => void = () => undefined;
  return {
    main: {
      post: (message: unknown) => receive(message),
      onMessage: (handler: (data: unknown) => void) => {
        serve = handler;
      },
    },
    worker: {
      post: (message: unknown) => serve(message),
      onMessage: (handler: (data: unknown) => void) => {
        receive = handler;
      },
    },
  };
};

it("hands the worker the folder main's dialog returned, and null on cancel or failure (guards a save into a folder nobody picked)", async () => {
  const { main, worker } = connected();
  const answers: (string | null | Error)[] = [
    "/Users/me/Documents",
    null,
    new Error("no window"),
    "bad\0path",
  ];
  serveFolderPicker(main, async () => {
    const next = answers.shift();
    if (next instanceof Error) throw next;
    return next ?? null;
  });
  const pick = createFolderPicker(worker);
  expect(await pick()).toBe("/Users/me/Documents");
  expect(await pick()).toBeNull();
  expect(await pick()).toBeNull();
  expect(await pick()).toBeNull();
});
