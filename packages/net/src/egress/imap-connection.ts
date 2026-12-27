import { ImapFlow } from "imapflow";

export interface ImapEndpoint {
  readonly host: string;
  readonly port: number;
  /** Replaces Node's default roots, for a self-signed server on 127.0.0.1. */
  readonly ca?: string;
}

export type ImapCredentials =
  | { readonly user: string; readonly pass: string }
  | { readonly user: string; readonly accessToken: string };

export type ImapConnection = ImapFlow;
export type { FetchMessageObject, MessageStructureObject } from "imapflow";

export function createImapConnection(
  { host, port, ca }: ImapEndpoint,
  auth: ImapCredentials,
): ImapConnection {
  if (ca !== undefined && host !== "127.0.0.1")
    throw new Error("A certificate authority is only accepted for a server on this computer");
  const connection = new ImapFlow({
    host,
    port,
    auth: { ...auth },
    secure: true,
    tls: { rejectUnauthorized: true, minVersion: "TLSv1.2", ...(ca === undefined ? {} : { ca }) },
    logger: false,
    emitLogs: false,
    disableAutoIdle: true,
  });
  // Without a listener a socket error crashes the process; the pending command rejects with it.
  connection.on("error", () => connection.close());
  return connection;
}
