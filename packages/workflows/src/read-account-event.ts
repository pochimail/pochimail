import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { accountEventOf } from "@pochimail/mailbox/policies/account-event";

/** The only reader of a synced subject: it keeps what the subject proves and drops the subject. */
export function readAccountEvent(message: IncomingMessage): IncomingMessage {
  const accountEvent = accountEventOf(message);
  return { ...message, subject: "", ...(accountEvent === undefined ? {} : { accountEvent }) };
}
