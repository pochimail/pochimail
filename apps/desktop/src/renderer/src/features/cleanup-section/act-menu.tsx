import { Button } from "@pochimail/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@pochimail/ui/components/dropdown-menu";
import { ActSwatch, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ChevronDownIcon } from "lucide-react";
import type { Decision } from "./section-plan.ts";

const SWATCH: Readonly<Record<Decision, SpaceSegment["pattern"]>> = {
  archive: "archive",
  unsubscribe: "unsubscribe",
  trash: "trash",
  keep: "kept",
};

const Swatch = ({ decision }: { readonly decision: Decision }) => (
  <ActSwatch pattern={SWATCH[decision]} className="size-3 shrink-0 rounded-bar border" />
);

export function ActMenu({
  name,
  decision,
  acts,
  open,
  onOpenChange,
  onChoose,
  t,
}: {
  readonly name: string;
  readonly decision: Decision | null;
  readonly acts: readonly Decision[];
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onChoose: (decision: Decision) => void;
  readonly t: T;
}) {
  const label = t(decision === null ? "section.decision.none" : `section.decision.${decision}`);
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t("section.row.act", { name, act: label })}
          className="max-w-40 shrink-0 gap-1.5"
        >
          {decision !== null && <Swatch decision={decision} />}
          <span className="min-w-0 truncate">{label}</span>
          <ChevronDownIcon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={decision ?? ""}
          onValueChange={(value) => {
            const chosen = acts.find((act) => act === value);
            if (chosen !== undefined) onChoose(chosen);
          }}
        >
          {acts.map((act) => (
            <DropdownMenuRadioItem key={act} value={act}>
              <Swatch decision={act} />
              {t(`section.decision.${act}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
