import { Button } from "@pochimail/ui/components/button";
import { DialogFooter } from "@pochimail/ui/components/dialog";
import { TextField } from "@pochimail/ui/components/text-field";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { type Connected, useConnectImap } from "#renderer/lib/use-connect-account.ts";
import type { InputOf } from "#shared/ipc/contract.ts";
import { MAIL_SERVICES } from "#shared/mail-services.ts";

const TLS_PORT = "993";

const PROBLEMS: Record<"unreachable" | "storage-unavailable" | "unknown", MessageKey> = {
  unreachable: "connect.imap.unreachable",
  "storage-unavailable": "connect.storageUnavailable",
  unknown: "connect.failed",
};

type Provider = InputOf<"accounts.connectImap">["provider"];
export type ImapServer = InputOf<"accounts.connectImap">["server"] & object;
/** A provider picked by name, or any other one, whose server is typed. */
export type ImapChoice = NonNullable<Provider> | "other";

/** The typed server, starting from the one an account already uses. */
function useServerFields(server: ImapServer | undefined) {
  const [host, setHost] = useState(server?.host ?? "");
  const [port, setPort] = useState(server === undefined ? TLS_PORT : String(server.port));
  return { host, setHost, port, setPort };
}

/** Address and password; the server is asked only of a provider that was not picked by name. */
export function ImapForm({
  choice,
  address: known = "",
  server,
  onAddressChange,
  onConnected,
  onBack,
  children,
}: {
  readonly choice: ImapChoice;
  readonly address?: string | undefined;
  readonly server?: ImapServer | undefined;
  readonly onAddressChange: (address: string) => void;
  readonly onConnected: (connected: Connected) => Promise<void>;
  readonly onBack: () => void;
  /** Shown under the address, so that nothing moves the field being typed in. */
  readonly children?: ReactNode;
}) {
  const t = useT();
  const [address, setAddress] = useState(known);
  const [password, setPassword] = useState("");
  const { host, setHost, port, setPort } = useServerFields(server);
  const { connect, cancel } = useConnectImap(onConnected);
  const manual = choice === "other";
  const appPassword = choice !== "other" && choice !== "gmx";
  const form = useRef<HTMLFormElement>(null);
  // After the dialog has noted what to return to; a known address leaves only the password.
  useEffect(() => {
    const field = known === "" ? "input[type=email]" : "input[type=password]";
    queueMicrotask(() => (form.current?.querySelector(field) as HTMLElement | null)?.focus());
  }, [known]);
  // Leaving the form, by any way out, stops a sign-in still running.
  const { mutate: abort } = cancel;
  useEffect(() => () => abort(), [abort]);
  const outcome = connect.data?.outcome;
  const reason = outcome?.status === "failed" ? outcome.reason : undefined;
  const wrongPassword = reason === "wrong-password";
  const service = choice === "other" ? undefined : MAIL_SERVICES[choice];
  const refused = reason === "wrong-password" ? undefined : reason;
  const failure = connect.isError ? "unknown" : refused;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const target =
      choice === "other"
        ? { server: { host: host.trim(), port: Number(port) } }
        : { provider: choice };
    connect.mutate(
      { address, password, ...target },
      // A refused password is typed again; the rest stays.
      {
        onSuccess: ({ outcome }) => {
          if (outcome.status === "failed" && outcome.reason === "wrong-password") setPassword("");
        },
      },
    );
  };
  return (
    <form ref={form} onSubmit={submit} className="flex flex-col gap-4 text-left">
      <TextField
        label={t("connect.imap.address")}
        type="email"
        autoComplete="email"
        required
        value={address}
        onChange={(event) => {
          const typed = event.target.value.trim();
          setAddress(typed);
          onAddressChange(typed);
        }}
      />
      {children}
      <TextField
        label={t(
          service?.label ?? (appPassword ? "connect.imap.appPassword" : "connect.imap.password"),
        )}
        type="password"
        required
        value={password}
        error={wrongPassword ? t(service?.refused ?? "connect.imap.wrongPassword") : undefined}
        hint={manual ? t("connect.imap.password.hint") : undefined}
        onChange={(event) => setPassword(event.target.value)}
      />
      {manual && (
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <TextField
            label={t("connect.imap.server")}
            required
            spellCheck={false}
            pattern="[^\s\/:@]+"
            value={host}
            onChange={(event) => setHost(event.target.value.trim())}
          />
          <TextField
            label={t("connect.imap.port")}
            type="number"
            required
            min={1}
            max={65535}
            value={port}
            onChange={(event) => setPort(event.target.value)}
          />
        </div>
      )}
      {failure !== undefined && (
        <p role="alert" className="m-0 text-ui">
          {t(failure === "unreachable" && !manual ? "connect.imap.offline" : PROBLEMS[failure])}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onBack}>
          {t("connect.imap.back")}
        </Button>
        <Button type="submit" disabled={connect.isPending}>
          {t(connect.isPending ? "connect.imap.connecting" : "connect.imap.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
