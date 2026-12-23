import { suspiciousDomainFlag } from "@pochimail/classification/policies/suspicious-rules";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";

export function flagSuspicious(message: IncomingMessage): IncomingMessage {
  if (message.suspicious !== undefined) return message;
  const flag = suspiciousDomainFlag(message.from);
  return flag === undefined ? message : { ...message, suspicious: flag };
}
