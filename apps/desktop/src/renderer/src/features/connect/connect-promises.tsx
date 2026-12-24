import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";

const PROMISES: readonly (readonly ["local" | "readOnly" | "password", IconName])[] = [
  ["local", "device"],
  ["readOnly", "shield"],
  ["password", "key"],
];

export function ConnectPromises({ device }: { device: string }) {
  const t = useT();
  return (
    <ul
      aria-label={t("connect.promises.heading")}
      className="m-0 flex list-none flex-col gap-2.5 p-0 text-left text-ui leading-snug"
    >
      {PROMISES.map(([promise, icon]) => (
        <li key={promise} className="flex items-start gap-2.5">
          <Icon name={icon} className="mt-0.5 size-4 text-muted-foreground" />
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
