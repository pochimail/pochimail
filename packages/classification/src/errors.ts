import { DomainError } from "@pochimail/kernel/errors";

export class AiUnavailable extends DomainError {
  constructor(message = "Local AI is unavailable") {
    super("ai.unavailable", message);
  }
}

export class AiInvalidOutput extends DomainError {
  constructor(message = "Local AI output did not match the schema") {
    super("ai.invalid_output", message);
  }
}
