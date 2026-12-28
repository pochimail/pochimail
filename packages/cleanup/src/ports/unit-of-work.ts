import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { Cancelled, StorageError } from "@pochimail/kernel/errors";
import type { EventSink } from "@pochimail/kernel/event-sink";
import type { Result } from "@pochimail/kernel/result";
import type { DigestStateReader, DigestStateRepository } from "./digest-state-repository.ts";
import type { KeepRuleRepository } from "./keep-rule-repository.ts";
import type { MailboxFacts } from "./mailbox-facts.ts";
import type { SenderDomainRepository } from "./sender-domain-repository.ts";
import type { ServiceChoiceRepository } from "./service-choice-repository.ts";
import type { ServiceReads } from "./service-reads.ts";
import type { SuggestionReader, SuggestionRepository } from "./suggestion-repository.ts";

export interface CleanupTransaction {
  readonly repositories: {
    readonly suggestions: SuggestionRepository;
    readonly digestState: DigestStateRepository;
    readonly keepRules: KeepRuleRepository;
    readonly senderDomains: SenderDomainRepository;
    readonly serviceChoices: ServiceChoiceRepository;
  };
  readonly events: EventSink;
}

export interface CleanupUnitOfWork {
  readonly reads: {
    readonly mailboxFacts: MailboxFacts;
    readonly services: ServiceReads;
    readonly suggestions: SuggestionReader;
    readonly digestState: DigestStateReader;
    readonly keepRules: Pick<KeepRuleRepository, "list">;
    readonly senderDomains: Pick<SenderDomainRepository, "of" | "hashesOf">;
    readonly serviceChoices: Pick<ServiceChoiceRepository, "list">;
  };
  run<T, E>(
    work: (tx: CleanupTransaction) => Promise<Result<T, E>>,
    signal?: CancelSignal,
  ): AsyncResult<T, E | StorageError | Cancelled>;
}
