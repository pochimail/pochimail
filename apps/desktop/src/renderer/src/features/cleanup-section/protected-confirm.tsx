import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import type { ComponentProps } from "react";

type ProtectedConfirmProps = ComponentProps<"div"> & {
  readonly count: number;
  readonly onPick: () => void;
};

export function ProtectedConfirm({
  count,
  onPick,
  className,
  children,
  ...props
}: ProtectedConfirmProps) {
  const t = useT();
  return (
    <div role="alert" className={cn("flex flex-wrap items-center gap-3", className)} {...props}>
      <p className="m-0 min-w-0 flex-1 text-caption">{t("section.protected.confirm", { count })}</p>
      <Button size="sm" variant="secondary" onClick={onPick}>
        {t("section.protected.pick")}
      </Button>
      {children}
    </div>
  );
}
