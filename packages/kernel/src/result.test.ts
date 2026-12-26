import { expect, it } from "vitest";
import { StorageError } from "./errors.ts";
import { err, ok, type Result, unwrap } from "./result.ts";

// Guards: forgetting the failure branch must not compile, and expected failures are values.
it("narrows exhaustively and carries typed errors without throwing", () => {
  const fetchPage = (): Result<number, StorageError> => err(new StorageError("disk full"));
  const result = fetchPage();
  if (result.ok) throw new Error("expected Err");
  expect(result.error.code).toBe("storage.failed");
  expect(result.error instanceof StorageError && result.error.message).toBe("disk full");
  // @ts-expect-error `value` does not exist before narrowing on `ok`
  void result.value;
});

// Guards: a test helper that hands back garbage for an Err instead of failing the test that unwrapped it.
it("unwrap returns an Ok value and throws for an Err", () => {
  expect(unwrap(ok(3))).toBe(3);
  expect(() => unwrap(err(new StorageError()))).toThrow();
});
