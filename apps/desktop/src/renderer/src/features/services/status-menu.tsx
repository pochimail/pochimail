import {
  SERVICE_STATUSES,
  type ServiceStatus,
} from "@pochimail/cleanup/ports/service-choice-repository";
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
import { cn } from "@pochimail/ui/lib/utils";
import type { ServiceChange } from "./use-service-choice.ts";

const NONE = "none";

export function StatusMenu({
  status,
  name,
  className,
  onChoose,
}: {
  readonly status: ServiceStatus | null;
  readonly name: string;
  readonly className?: string;
  readonly onChoose: (change: ServiceChange, said: string) => void;
}) {
  const t = useT();
  const shown = status === null ? t("services.status.set") : t(`services.status.${status}`);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant={status === null ? "ghost" : "secondary"}
          className={cn(className)}
          aria-label={t("services.status.of", { status: shown, name })}
        >
          {shown}
          <Icon name="down" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={status ?? NONE}
          onValueChange={(value) => {
            const to = SERVICE_STATUSES.find((each) => each === value) ?? null;
            if (to === status) return;
            onChoose(
              { status: to },
              to === null
                ? t("services.status.cleared")
                : t("services.status.marked", { status: t(`services.status.${to}`) }),
            );
          }}
        >
          {SERVICE_STATUSES.map((each) => (
            <DropdownMenuRadioItem key={each} value={each}>
              {t(`services.status.${each}`)}
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuRadioItem value={NONE}>{t("services.status.none")}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
