import type { MailCommands, MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { MailReader } from "@pochimail/mailbox/ports/mail-reader";

export interface MailProvider extends MailReader<MailProviderError>, MailCommands {}
