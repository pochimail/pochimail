import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { RecommendationRow } from "@pochimail/ui/components/recommendation-row";
import { StatusStrip } from "@pochimail/ui/components/status-strip";
import { t } from "@pochimail/ui/i18n/format.ts";
import { deviceLabel } from "@pochimail/ui/i18n/locale.ts";
import type { Locale } from "@pochimail/ui/i18n/messages.ts";
import { useState } from "react";

export function PseudoLocalePreview({ locale = "pseudo" }: { readonly locale?: Locale }) {
  const options = { locale };
  const device = deviceLabel(locale);
  const [paused, setPaused] = useState(false);
  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <StatusStrip
        progress={62}
        headline={t("overview.sorting", { device }, options)}
        status={t("overview.email.count", { count: 1240 }, options)}
      >
        <Button variant="secondary" size="sm" onClick={() => setPaused((p) => !p)}>
          {paused ? t("overview.resume", {}, options) : t("overview.pause", {}, options)}
        </Button>
        <Button size="sm">{t("scan.line.checkNow", {}, options)}</Button>
      </StatusStrip>
      <ul className="m-0 min-w-0 p-0">
        <RecommendationRow
          icon={<Icon name="trash" />}
          sentence={t("overview.rec.promotions.sentence", { count: 92 }, options)}
          reason={t("overview.promise.device", { device }, options)}
          size="3.1 GB"
          reviewLabel={t("overview.see.promotions", {}, options)}
        />
      </ul>
      <p className="m-0 min-w-0 text-ui break-words text-foreground-tertiary">
        {t("scan.line.done", { when: t("scan.justNow", {}, options), count: 1240 }, options)}
      </p>
    </div>
  );
}
