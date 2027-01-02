import { ANY_SERVER, serviceNamed } from "@pochimail/providers/registry";
import { Button } from "@pochimail/ui/components/button";
import { DialogFooter } from "@pochimail/ui/components/dialog";
import { TextField } from "@pochimail/ui/components/text-field";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { brandOf } from "#providers/brands.ts";
import {
  type Connected,
  type PasswordInput,
  useConnectPassword,
} from "#renderer/lib/use-connect-account.ts";

const TLS_PORT = "993";

const PROBLEMS: Partial<Record<string, MessageKey>> = {
  unreachable: "connect.password.unreachable",
  "storage-unavailable": "connect.storageUnavailable",
  "provider-failed": "connect.providerFailed",
};

/** A picked service's server is bundled, so not reaching it means being offline. */
const problemOf = (failure: string, typedServer: boolean): MessageKey =>
  failure === "unreachable" && !typedServer
    ? "connect.password.offline"
    : (PROBLEMS[failure] ?? "connect.failed");

export type MailServer = PasswordInput["server"] & object;
/** A service picked by name, or the adapter's own id for any other, whose server is typed. */
export type PasswordChoice = PasswordInput["provider"];

/** The typed server, starting from the one an account already uses. */
function useServerFields(server: MailServer | undefined) {
  const [host, setHost] = useState(server?.host ?? "");
  const [port, setPort] = useState(server === undefined ? TLS_PORT : String(server.port));
  return { host, setHost, port, setPort };
}

/** Address and password; the server is asked only of a provider that was not picked by name. */
export function PasswordForm({
  choice,
  address: known = "",
  server,
  onAddressChange,
  onConnected,
  onBack,
  children,
}: {
  readonly choice: PasswordChoice;
  readonly address?: string | undefined;
  readonly server?: MailServer | undefined;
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
  const { connect, cancel } = useConnectPassword(onConnected);
  const service = serviceNamed(choice);
  const manual = service === undefined;
  const vendor = manual ? host.trim() : service.name;
  const words = brandOf(choice).wording?.[useLocale()];
  const passwordLabel =
    words?.passwordLabel ??
    t(manual || service.ownPassword ? "connect.password.password" : "connect.password.appPassword");
  const refusedWords =
    words?.refused ??
    t(
      service?.wantsAppPassword
        ? "connect.password.wrongPassword.app"
        : "connect.password.wrongPassword",
    );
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
  const refused = wrongPassword ? undefined : reason;
  const failure = connect.isError ? "unknown" : refused;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const target = manual ? { server: { host: host.trim(), port: Number(port) } } : {};
    connect.mutate(
      { provider: choice, address, password, ...target },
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
        label={t("connect.password.address")}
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
        label={passwordLabel}
        type="password"
        required
        value={password}
        error={wrongPassword ? refusedWords : undefined}
        hint={manual ? t("connect.password.password.hint") : undefined}
        onChange={(event) => setPassword(event.target.value)}
      />
      {manual && (
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <TextField
            label={t("connect.password.server", { provider: ANY_SERVER.name })}
            required
            spellCheck={false}
            pattern="[^\s\/:@]+"
            value={host}
            onChange={(event) => setHost(event.target.value.trim())}
          />
          <TextField
            label={t("connect.password.port")}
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
          {t(problemOf(failure, manual), { vendor })}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onBack}>
          {t("connect.password.back")}
        </Button>
        <Button type="submit" disabled={connect.isPending}>
          {t(connect.isPending ? "connect.password.connecting" : "connect.password.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
