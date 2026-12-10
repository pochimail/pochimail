import { Cancelled, type StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import type { Exporter } from "../ports/exporter.ts";

export interface FakeExporter extends Exporter {
  readonly faults: Faults<StorageError>;
}

export function createFakeExporter(): FakeExporter {
  const faults = createFaults<StorageError>();
  return {
    faults,
    async export(request, signal) {
      if (signal.aborted) return err(new Cancelled());
      const failure = faults.take();
      if (failure) return err(failure);
      const text =
        request.format === "json"
          ? JSON.stringify({ workspaceId: request.workspaceId, scope: request.scope })
          : `workspaceId,scope\n${request.workspaceId},${request.scope}\n`;
      return ok({
        filename: `pochimail-${request.scope}.${request.format}`,
        bytes: new TextEncoder().encode(text),
      });
    },
  };
}
