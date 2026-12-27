import { Button } from "@pochimail/ui/components/button";
import { TextField } from "@pochimail/ui/components/text-field";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { imapPresetQuery } from "#renderer/lib/query/account-queries.ts";
import { type Connected, useConnectImap } from "#renderer/lib/use-connect-account.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

const ADDRESS = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const TLS_PORT = "993";

const PROBLEMS: Record<"unreachable" | "storage-unavailable" | "unknown", MessageKey> = {
  unreachable: "connect.imap.unreachable",
  "storage-unavailable": "connect.storageUnavailable",
  unknown: "connect.failed",
};

/** Address and password; the server is asked only for a domain without a preset. */
export function ImapForm({
  address: known = "",
  onConnected,
  onBack,
}: {
  readonly address?: string | undefined;
  readonly onConnected: (connected: Connected) => Promise<void>;
  readonly onBack: () => void;
}) {
  const t = useT();
  const client = useWorkerClient();
  const [address, setAddress] = useState(known);
  const [password, setPassword] = useState("");
  const [host, setHost] = useState("");
  const [port, setPort] = useState(TLS_PORT);
  const { connect, cancel } = useConnectImap(onConnected);
  const preset = useQuery({
    ...imapPresetQuery(client, address),
    enabled: ADDRESS.test(address),
  });
  const manual = preset.data?.known === false;
  const outcome = connect.data?.outcome;
  const reason = outcome?.status === "failed" ? outcome.reason : undefined;
  const wrongPassword = reason === "wrong-password";
  const refused = reason === "wrong-password" ? undefined : reason;
  const failure = connect.isError ? "unknown" : refused;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const server = manual ? { host: host.trim(), port: Number(port) } : undefined;
    connect.mutate(
      { address, password, ...(server === undefined ? {} : { server }) },
      // A refused password is typed again; the rest stays.
      {
        onSuccess: ({ outcome }) => {
          if (outcome.status === "failed" && outcome.reason === "wrong-password") setPassword("");
        },
      },
    );
  };
  const back = () => {
    if (connect.isPending) cancel.mutate();
    onBack();
  };

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-sm flex-col gap-4 text-left">
      <TextField
        label={t("connect.imap.address")}
        type="email"
        autoComplete="email"
        required
        autoFocus={known === ""}
        value={address}
        onChange={(event) => setAddress(event.target.value.trim())}
      />
      <TextField
        label={t("connect.imap.password")}
        type="password"
        required
        autoFocus={known !== ""}
        value={password}
        error={wrongPassword ? t("connect.imap.wrongPassword") : undefined}
        hint={t("connect.imap.password.hint")}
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
          {t(PROBLEMS[failure])}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={back}>
          {t("connect.imap.back")}
        </Button>
        <Button type="submit" disabled={connect.isPending || preset.isFetching}>
          {t(connect.isPending ? "connect.imap.connecting" : "connect.imap.submit")}
        </Button>
      </div>
    </form>
  );
}
