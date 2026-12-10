import type { WorkspaceId } from "./ids.ts";

export interface EventEnvelope {
  readonly id: string;
  readonly type: string;
  readonly workspaceId: WorkspaceId;
}
