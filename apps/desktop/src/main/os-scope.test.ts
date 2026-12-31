// Guards: anything but a well-formed worker message changing which folders and accounts the OS calls accept.
import { expect, it } from "vitest";
import { createOsScope } from "./os-scope.ts";

it("keeps the last valid scope and starts with nothing allowed", () => {
  const scope = createOsScope();
  expect(scope.current()).toEqual({ folders: [] });
  const sent = { type: "os-scope", folders: ["/docs"] };
  scope.receive(sent);
  scope.receive({ type: "os-scope", folders: [""] });
  scope.receive({ type: "notify" });
  expect(scope.current()).toMatchObject({ folders: ["/docs"] });
});
