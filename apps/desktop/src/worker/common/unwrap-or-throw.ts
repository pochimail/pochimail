/** Kernel `unwrap` drops the error, so a procedure throws it itself for the IPC layer to report. */
export const unwrapOrThrow = <T>(
  result: { ok: true; value: T } | { ok: false; error: Error },
): T => {
  if (!result.ok) throw result.error;
  return result.value;
};
