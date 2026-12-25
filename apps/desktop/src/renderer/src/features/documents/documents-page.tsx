import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { actionText, leadText, saysText } from "./documents-copy.ts";
import { DocumentsFolder, FolderGone } from "./documents-folder.tsx";
import { DocumentsMasthead } from "./documents-masthead.tsx";
import { DocumentsStates } from "./documents-states.tsx";
import {
  type Action,
  type Kinds,
  loadStatus,
  type Pochi,
  pochiSays,
  saveGroups,
  sheetOf,
  showsMeanwhile,
  summaryOf,
} from "./documents-view.ts";
import { HideDialog } from "./hide-dialog.tsx";
import { Library } from "./library.tsx";
import { OtherArea } from "./other-types.tsx";
import { SaveDialog } from "./save-dialog.tsx";
import { useShownIssuers } from "./use-document-issuers.ts";
import { useDocuments } from "./use-documents.ts";

const noteOf = (t: T, summary: ReturnType<typeof summaryOf> | undefined) => {
  if (summary === undefined || summary.count === 0) return undefined;
  const unread = summary.unread > 0 ? [t("documents.unread", { count: summary.unread })] : [];
  return [t("documents.found", { count: summary.count }), ...unread].join(" · ");
};

function PochiAction({
  pochi,
  unsaved,
  busy,
  on,
  t,
}: {
  readonly pochi: Pochi;
  readonly unsaved: number;
  readonly busy: boolean;
  readonly on: Record<Exclude<Action, "none">, () => void>;
  readonly t: T;
}) {
  const action = pochi.action;
  if (action === "none") return null;
  return (
    <Button variant={action === "hide" ? "pick" : "primary"} disabled={busy} onClick={on[action]}>
      {actionText(t, action, pochi.says, unsaved)}
    </Button>
  );
}

function DocumentsDialogs({
  d,
  found,
  confirming,
  hiding,
  mailbox,
  onClose,
  t,
}: {
  readonly d: Pick<
    ReturnType<typeof useDocuments>,
    "otherTypes" | "hide" | "save" | "chooseFolder"
  >;
  readonly found: Kinds | undefined;
  readonly confirming: boolean;
  readonly hiding: boolean;
  readonly mailbox: string;
  readonly onClose: () => void;
  readonly t: T;
}) {
  const device = useDeviceLabel();
  const types = d.otherTypes.data;
  if (confirming && found !== undefined)
    return (
      <SaveDialog
        groups={saveGroups(found.kinds)}
        count={summaryOf(found).unsaved}
        hidden={types?.hidden ?? 0}
        mailbox={mailbox}
        device={device}
        saving={d.save.isPending}
        onSave={() => d.save.mutate({}, { onSettled: onClose })}
        onChange={(kind) => d.chooseFolder.mutate(kind)}
        onCancel={onClose}
        t={t}
      />
    );
  if (hiding)
    return (
      <HideDialog
        count={types?.counts["small-picture"] ?? 0}
        mailbox={mailbox}
        hiding={d.hide.isPending}
        onHide={() => d.hide.mutate(undefined, { onSettled: onClose })}
        onCancel={onClose}
        t={t}
      />
    );
  return null;
}

export function DocumentsPage() {
  const t = useT();
  const navigate = useNavigate();
  const search = useSearch({ strict: false });
  const d = useDocuments();
  const [confirming, setConfirming] = useState(false);
  const [hiding, setHiding] = useState(false);

  const mailbox =
    d.provider === undefined ? t("documents.mailbox.any") : t(`accounts.provider.${d.provider}`);
  const found = d.kinds.data;
  const summary = found === undefined ? undefined : summaryOf(found);
  const status = loadStatus({ noAccount: d.noAccount, failed: d.kinds.isError });
  const { shown, issuers } = useShownIssuers(d.accountIds, found, search);
  const sheet =
    issuers.query.isLoading || d.otherTypes.isLoading ? "loading" : sheetOf({ status, found });
  const pochi = pochiSays({
    status,
    found,
    answer: d.lastSave,
    folderFailed: d.chooseFolder.isError,
    reading: d.scanning,
    shown,
    smallPictures: d.otherTypes.data?.counts["small-picture"],
  });
  const busy = d.save.isPending || d.chooseFolder.isPending || d.hide.isPending;
  const meanwhile = showsMeanwhile({ sheet, found, scanning: d.scanning });
  const on: Record<Exclude<Action, "none">, () => void> = {
    save: () => setConfirming(true),
    hide: () => setHiding(true),
    "choose-folder": () => d.chooseFolder.mutate(null),
    "choose-again": () => d.chooseFolder.mutate(found?.unreachable?.kind ?? null),
    retry: () => void d.kinds.refetch(),
    "retry-save": d.retrySave,
  };
  const folder = found !== undefined && <DocumentsFolder found={found} d={d} busy={busy} t={t} />;
  const scope = (next: { kind?: DocumentKind; year?: string }) => {
    d.save.reset();
    if (!d.chooseFolder.isPending) d.chooseFolder.reset();
    void navigate({ to: ".", search: (previous) => ({ ...previous, year: undefined, ...next }) });
  };

  return (
    <main className="@container flex w-full flex-col">
      <DocumentsMasthead
        title={t("documents.title")}
        note={noteOf(t, summary)}
        pose={pochi.state}
        says={saysText(t, pochi.says, mailbox)}
        lead={leadText(t, pochi.says)}
      >
        {pochi.action === "none" ? undefined : (
          <PochiAction pochi={pochi} unsaved={summary?.unsaved ?? 0} busy={busy} on={on} t={t} />
        )}
      </DocumentsMasthead>
      <PageBody page="documents">
        {!meanwhile && sheet !== "loading" && folder}
        {found !== undefined && (
          <FolderGone
            found={found}
            busy={busy}
            onChoose={(kind) => d.chooseFolder.mutate(kind)}
            t={t}
          />
        )}
        {sheet !== "library" && (
          <DocumentsStates sheet={sheet} unread={summary?.unread ?? 0} t={t} />
        )}
        {sheet === "library" && found !== undefined && (
          <Library
            found={found}
            accountIds={d.accountIds}
            shown={shown}
            issuers={issuers}
            mailbox={mailbox}
            meanwhile={
              meanwhile ? (
                <aside aria-labelledby="meanwhile-title" className="flex min-w-0 flex-col gap-3">
                  <h2 id="meanwhile-title" className={SECTION_TITLE_CLASS}>
                    {t("documents.meanwhile.title")}
                  </h2>
                  <p className="m-0 text-ui text-muted-foreground">
                    {t("documents.meanwhile.body")}
                  </p>
                  {folder}
                </aside>
              ) : undefined
            }
            other={<OtherArea shown={shown} d={d} mailbox={mailbox} onHide={on.hide} t={t} />}
            gone={found.unreachable !== null}
            saving={d.save.isPending}
            onScope={scope}
            onSave={(selection) => d.save.mutate(selection)}
            onChangeFolder={(kind) => d.chooseFolder.mutate(kind)}
            t={t}
          />
        )}
      </PageBody>
      <DocumentsDialogs
        d={d}
        found={found}
        confirming={confirming}
        hiding={hiding}
        mailbox={mailbox}
        onClose={() => {
          setConfirming(false);
          setHiding(false);
        }}
        t={t}
      />
    </main>
  );
}
