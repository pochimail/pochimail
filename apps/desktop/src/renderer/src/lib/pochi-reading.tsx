import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { Reading } from "./moves.ts";

export function PochiSays({
  thinking = false,
  title,
  detail,
}: {
  readonly thinking?: boolean;
  readonly title: string;
  readonly detail?: string;
}) {
  return (
    <section aria-live="polite" className="flex items-start gap-4">
      <PochiPresence state={thinking ? "thinking" : "idle"} size="sm" className="shrink-0" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="m-0 font-display text-section leading-heading text-balance">{title}</p>
        {detail !== undefined && <p className="m-0 text-body text-muted-foreground">{detail}</p>}
      </div>
    </section>
  );
}

const stoppedWords = (reason: Extract<Reading, { state: "stopped" }>["reason"], t: T) =>
  reason === "offline" ? t("scan.line.offline") : t(`scan.line.reason.${reason}`);

export function PochiReading({ reading, t }: { readonly reading: Reading; readonly t: T }) {
  const words =
    reading.state === "stopped"
      ? {
          title: t("cleanup.stopped.title"),
          detail: `${stoppedWords(reading.reason, t)} ${t("cleanup.stopped.detail")}`,
        }
      : {
          title: t(`cleanup.${reading.state}.title`, { count: reading.read }),
          detail: t(`cleanup.${reading.state}.detail`),
        };
  return <PochiSays thinking={reading.state === "reading"} {...words} />;
}
