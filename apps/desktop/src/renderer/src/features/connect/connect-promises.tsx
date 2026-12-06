import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { KeyRoundIcon, type LucideIcon, MonitorIcon, ShieldIcon } from "lucide-react";

const PROMISES: readonly (readonly ["local" | "readOnly" | "password", LucideIcon])[] = [
  ["local", MonitorIcon],
  ["readOnly", ShieldIcon],
  ["password", KeyRoundIcon],
];

/** What Pochimail commits to before any account is connected (docs/product.md); `device` is already localized. */
export function ConnectPromises({ device }: { device: string }) {
  const t = useT();
  return (
    <ul
      aria-label={t("connect.promises.heading")}
      className="m-0 flex list-none flex-col gap-2.5 p-0 text-left text-ui leading-snug"
    >
      {PROMISES.map(([promise, Icon]) => (
        <li key={promise} className="flex items-start gap-2.5">
          <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span>
            <span className="font-semibold">
              {t(`connect.promise.${promise}.title`, { device })}
            </span>{" "}
            {t(`connect.promise.${promise}.body`)}
          </span>
        </li>
      ))}
    </ul>
  );
}
