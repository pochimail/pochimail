import { ProviderFailed } from "@pochimail/kernel/errors";

export class FolderOptInRequired extends ProviderFailed {
  constructor() {
    super("Organizing on this server needs folders, which are not turned on");
  }
}

/** No answer came from a server: a certificate, or a connection that never stood. */
export class ConnectionFailed extends ProviderFailed {
  constructor() {
    super("The connection to the mail server failed");
  }
}
