import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ArchiveIcon, type LucideIcon, MailXIcon, Trash2Icon } from "lucide-react";
import type { Act, Move } from "./moves.ts";
import { sizeLabel } from "./size-label.ts";

export const ACT_ICON: Readonly<Record<Act, LucideIcon>> = {
  archive: ArchiveIcon,
  unsubscribe: MailXIcon,
  trash: Trash2Icon,
};

export function moveCopy(move: Move, t: T) {
  const senders = t("section.plan.senders", { count: move.senders });
  const rule = t("cleanup.move.rule");
  switch (move.act) {
    case "archive":
      return {
        title:
          move.type === "newsletter"
            ? t("cleanup.move.archiveNewsletters", { count: move.emails })
            : t("cleanup.move.archive", { count: move.emails }),
        detail: `${senders} · ${rule}`,
      };
    case "unsubscribe":
      return {
        title: t("cleanup.move.unsubscribe", { count: move.unsubscribable }),
        detail: t("cleanup.move.unsubscribeThen", { count: move.emails }),
      };
    case "trash":
      return {
        title: t("cleanup.move.trash", { count: move.emails }),
        detail: [
          senders,
          rule,
          ...(move.sizeBytes
            ? [t("section.plan.frees", { size: sizeLabel(move.sizeBytes, t) })]
            : []),
        ].join(" · "),
      };
  }
}
