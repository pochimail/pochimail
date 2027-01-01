import { CONNECTION_MARKS, type ConnectionMark } from "@pochimail/mailbox/policies/connections";
import { Button } from "@pochimail/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@pochimail/ui/components/dropdown-menu";
import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useId } from "react";

const NONE = "none";

export function StatusMenu({
  mark,
  name,
  onMark,
}: {
  readonly mark: ConnectionMark | null;
  readonly name: string;
  readonly onMark: (mark: ConnectionMark | null) => void;
}) {
  const t = useT();
  const note = useId();
  const shown = mark === null ? t("connections.status.set") : t(`connections.status.${mark}`);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="secondary"
          className="shrink-0 self-start"
          aria-label={t("connections.status.of", { status: shown, name })}
        >
          {shown}
          <Icon name="down" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-describedby={note}>
        <DropdownMenuRadioGroup
          value={mark ?? NONE}
          onValueChange={(value) => {
            const to = CONNECTION_MARKS.find((each) => each === value) ?? null;
            if (to !== mark) onMark(to);
          }}
        >
          {CONNECTION_MARKS.map((each) => (
            <DropdownMenuRadioItem key={each} value={each}>
              {t(`connections.status.${each}`)}
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuRadioItem value={NONE}>{t("connections.status.none")}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <p id={note} className="m-0 max-w-56 px-2 py-1.5 text-caption text-muted-foreground">
          {t("connections.status.note")}
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
