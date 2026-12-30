import { Sheet, SheetContent } from "@pochimail/ui/components/sheet";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useIsMutating } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import { withMove } from "#renderer/lib/nav-search.ts";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import { PLAN_KEY } from "#renderer/lib/query/review-queries.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { CleanupSection } from "./cleanup-section.tsx";
import { MoveList } from "./move-list.tsx";

function Section({
  type,
  back,
  onClose,
}: {
  readonly type: CleanupType;
  readonly back?: { readonly label: string; readonly onBack: () => void };
  readonly onClose: () => void;
}) {
  const { accountIds } = useSelectedAccounts();
  return (
    <CleanupSection
      key={`${type}:${accountIds.join(",")}`}
      type={type}
      back={back}
      onClose={onClose}
    />
  );
}

function AllMoves({ onClose }: { readonly onClose: () => void }) {
  const t = useT();
  const [picked, setPicked] = useState((): CleanupType | null => null);
  if (picked !== null)
    return (
      <Section
        type={picked}
        back={{ label: t("cleanup.moves.title"), onBack: () => setPicked(null) }}
        onClose={onClose}
      />
    );
  return (
    <>
      <PanelHead title={t("cleanup.moves.title")} />
      <MoveList onPick={setPicked} />
    </>
  );
}

/** A move's senders in a panel over the page, named by the `move` search param. */
export function SectionSheet() {
  const t = useT();
  const navigate = useNavigate();
  const { move } = useSearch({ strict: false });
  const { accountIds, loaded } = useSelectedAccounts();
  const held = useIsMutating({ mutationKey: PLAN_KEY }) > 0;
  if (move === undefined) return null;
  // Closing now would drop the progress, the result and its Undo.
  const close = () => {
    if (!held) void navigate({ to: ".", search: withMove(undefined) });
  };
  const body = () => {
    if (loaded && accountIds.length === 0)
      return (
        <>
          <PanelHead title={move === "all" ? t("cleanup.moves.title") : t(TYPE_LABELS[move])} />
          <EmptyCategoryState onAction={() => void navigate({ to: "/overview" })} />
        </>
      );
    return move === "all" ? <AllMoves onClose={close} /> : <Section type={move} onClose={close} />;
  };
  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent aria-describedby={undefined} withClose={false}>
        {body()}
      </SheetContent>
    </Sheet>
  );
}
