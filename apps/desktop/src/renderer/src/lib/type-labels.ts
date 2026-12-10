import type { EmailType } from "@pochimail/classification/model/email-type";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";

export const TYPE_LABELS: Readonly<Record<EmailType, MessageKey>> = {
  personal: "type.personal",
  transactional: "type.transactional",
  notification: "type.notification",
  newsletter: "type.newsletter",
  promotion: "type.promotion",
};
