import type { Account } from "@pochimail/accounts/model/account";
import { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { ReclassifyUnsure } from "@pochimail/workflows/use-cases/reclassify-unsure";
import { causeName } from "#shared/cause-name.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";
import type { ModelsControl } from "./model-host-client.ts";
import { modelsProcedures } from "./models-procedures.ts";
import { createModelsWatch } from "./models-watch.ts";

function watchModels(options: {
  readonly models: ModelsControl;
  readonly timer: Timer;
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly classifier: Classifier;
  readonly providerFor: (account: Account) => MailProvider;
  readonly clock: Clock;
  readonly logger: Logger;
  readonly settings: ManageSettings;
}) {
  const { uow, workspaceId, classifier, clock } = options;
  const reclassify = async (): Promise<void> => {
    const accounts = await new ListAccounts({ uow }).execute(workspaceId);
    if (!accounts.ok) return;
    for (const account of accounts.value) {
      const done = await new ReclassifyUnsure({
        uow,
        provider: options.providerFor(account),
        classifier,
        clock,
        workspaceId,
        accountId: account.id,
      })
        .execute(new AbortController().signal)
        .catch((cause: unknown) => {
          options.logger.error(`reclassify crashed (${causeName(cause)})`, {
            operation: "models.reclassify",
          });
          return undefined;
        });
      if (done !== undefined && !done.ok)
        options.logger.error("reclassify failed", { operation: "models.reclassify" });
    }
  };
  let emit: (event: EventOf<"app.events">) => void = () => undefined;
  const watch = createModelsWatch({
    models: options.models,
    timer: options.timer,
    emit: (event) => emit(event),
    choice: async () => {
      const current = await options.settings.get(options.workspaceId);
      return current.ok ? (current.value.aiModel ?? undefined) : undefined;
    },
    onReady: () => void reclassify(),
  });
  options.bus.subscribe("AccountStateChanged", async (event) => {
    if (event.payload.state === "connected") await watch.start();
  });
  void new ListAccounts({ uow: options.uow }).execute(options.workspaceId).then((listed) => {
    if (listed.ok && listed.value.length > 0) void watch.start();
  });
  return {
    control: {
      status: () => options.models.status(),
      retry: () => watch.retry(),
      select: (modelId: string | null) => watch.change(() => options.models.select(modelId)),
      verify: () => watch.change(() => options.models.verify()),
      remove: (modelId: string) => watch.change(() => options.models.remove(modelId)),
    },
    attach: (next: typeof emit) => {
      emit = next;
    },
  };
}

export function wireModels(options: {
  readonly models: ModelsControl | undefined;
  readonly timer: Timer;
  readonly bus: Pick<EventBus<DomainEvent>, "subscribe">;
  readonly uow: WorkflowUnitOfWork;
  readonly workspaceId: WorkspaceId;
  readonly classifier: Classifier;
  readonly providerFor: (account: Account) => MailProvider;
  readonly clock: Clock;
  readonly logger: Logger;
  readonly settings: ManageSettings;
}) {
  const { models, ...rest } = options;
  const watch = models && watchModels({ models, ...rest });
  return {
    procedures: modelsProcedures({
      models: watch?.control,
      settings: options.settings,
      workspaceId: options.workspaceId,
    }),
    attach: (emit: (event: EventOf<"app.events">) => void) => watch?.attach(emit),
  };
}
