import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Offline } from "@pochimail/kernel/errors";
import { err } from "@pochimail/kernel/result";
import { type ImapAccount, withConnection } from "./session.ts";

/** One IDLE session on INBOX, until the connection ends or `signal` aborts. */
export function idleInbox(
  account: ImapAccount,
  onChange: () => void,
  signal: CancelSignal,
): AsyncResult<void, MailProviderError> {
  return withConnection(account, signal, async (connection) => {
    await connection.mailboxOpen("INBOX", { readOnly: true });
    connection.on("exists", ({ count, prevCount }) => {
      if (count > prevCount) onChange();
    });
    // imapflow's keepalive ends an IDLE after 5 quiet minutes, so this also re-issues it.
    // `false` is a failed IDLE: stop, and let the caller back off.
    let idled: unknown;
    do idled = await connection.idle();
    while (idled !== false && connection.usable && !signal.aborted);
    return err(new Offline());
  });
}
