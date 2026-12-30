import { Button } from "@pochimail/ui/components/button";
import { DialogFooter } from "@pochimail/ui/components/dialog";
import { TextField } from "@pochimail/ui/components/text-field";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { type Connected, useConnectImap } from "#renderer/lib/use-connect-account.ts";
import type { InputOf } from "#shared/ipc/contract.ts";

const TLS_PORT = "993";

const PROBLEMS: Record<"unreachable" | "storage-unavailable" | "unknown", MessageKey> = {
  unreachable: "connect.imap.unreachable",
  "storage-unavailable": "connect.storageUnavailable",
  unknown: "connect.failed",
};

type Provider = InputOf<"accounts.connectImap">["provider"];
/** A provider picked by name, or any other one, whose server is typed. */
export type ImapChoice = NonNullable<Provider> | "other";

/** What the password field is called, and what a refusal says about it. */
interface PasswordWords {
  readonly label: MessageKey;
  readonly refused: MessageKey;
}

const PASSWORD: Record<ImapChoice, PasswordWords> = {
  icloud: {
    label: "connect.imap.appPassword.icloud",
    refused: "connect.imap.wrongPassword.icloud",
  },
  yahoo: { label: "connect.imap.appPassword", refused: "connect.imap.wrongPassword.app" },
  fastmail: { label: "connect.imap.appPassword", refused: "connect.imap.wrongPassword.app" },
  gmx: { label: "connect.imap.password", refused: "connect.imap.wrongPassword" },
  other: { label: "connect.imap.password", refused: "connect.imap.wrongPassword" },
};

/** Address and password; the server is asked only of a provider that was not picked by name. */
export function ImapForm({
  choice,
  address: known = "",
  onConnected,
  onBack,
}: {
  readonly choice: ImapChoice;
  readonly address?: string | undefined;
  readonly onConnected: (connected: Connected) => Promise<void>;
  readonly onBack: () => void;
}) {
  const t = useT();
  const [address, setAddress] = useState(known);
  const [password, setPassword] = useState("");
  const [host, setHost] = useState("");
  const [port, setPort] = useState(TLS_PORT);
  const { connect, cancel } = useConnectImap(onConnected);
  const manual = choice === "other";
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
        onChange={(event) => setAddress(event.target.value.trim())}
      />
      <TextField
        label={t(PASSWORD[choice].label)}
        type="password"
        required
        value={password}
        error={wrongPassword ? t(PASSWORD[choice].refused) : undefined}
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
