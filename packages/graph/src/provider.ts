import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type {
  MailCommands,
  MailProviderCapabilities,
  MailProviderError,
} from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, ProviderFailed } from "@pochimail/kernel/errors";
import { err } from "@pochimail/kernel/result";
import type { DisplayFieldsReader } from "@pochimail/mailbox/ports/display-fields-reader";
import type { MailReader, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import { GraphClient } from "./client.ts";
import { GraphDisplay } from "./display.ts";
import type { Identity } from "./mapping.ts";
import { GraphSync, type GraphSyncOptions } from "./sync.ts";

const GRAPH_CAPABILITIES: MailProviderCapabilities = {
  organization: "folders",
  archive: "move-to-archive-folder",
  batchModify: null,
  deltaSync: true,
  pushWakeups: false,
  unsubscribeSend: false,
};

interface GraphProviderDeps extends Identity {
  readonly http: RateLimitedClient;
  readonly tokens: OAuthTokenSource;
  readonly sync?: GraphSyncOptions;
}

export interface GraphProvider
  extends MailReader<MailProviderError>,
    MailCommands,
    DisplayFieldsReader<MailProviderError> {
  /** The signed-in mailbox's address: Microsoft's id token does not carry it for these scopes. */
  fetchAddress(signal: CancelSignal): AsyncResult<string, MailProviderError>;
}

export function createGraphProvider(deps: GraphProviderDeps): GraphProvider {
  const client = new GraphClient({
    http: deps.http,
    tokens: deps.tokens,
    accountId: deps.accountId,
  });
  const sync = new GraphSync(client, deps, deps.sync);
  const display = new GraphDisplay(client);
  const live = <T>(signal: CancelSignal, run: () => AsyncResult<T, MailProviderError>) =>
    signal.aborted ? Promise.resolve(err(new Cancelled())) : run();
  return {
    capabilities: GRAPH_CAPABILITIES,
    sync: (cursor: SyncCursor | null, signal) => live(signal, () => sync.execute(cursor, signal)),
    applyCommands: (_commands, signal) =>
      live(signal, async () => err(new ProviderFailed("Outlook actions are not supported"))),
    fetchBody: (messageId, signal) => live(signal, () => display.body(messageId, signal)),
    fetchDisplayFields: (ids, signal) => live(signal, () => display.fields(ids, signal)),
    fetchAddress: (signal) => live(signal, () => display.address(signal)),
  };
}
