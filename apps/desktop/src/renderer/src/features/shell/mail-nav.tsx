import type { EmailType } from "@pochimail/classification/model/email-type";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuLabel,
} from "@pochimail/ui/components/sidebar";
import { SidebarMenuNew } from "@pochimail/ui/components/sidebar-menu-new";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { Link } from "@tanstack/react-router";
import { AtSignIcon, HashIcon, NewspaperIcon, TagIcon } from "lucide-react";
import type { ComponentType } from "react";
import { CLEANUP_TYPES, type CleanupType } from "#renderer/lib/cleanup-types.ts";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";

const TYPE_NAV: Record<
  CleanupType,
  { label: MessageKey; icon: ComponentType<{ className?: string }> }
> = {
  notification: { label: TYPE_LABELS.notification, icon: AtSignIcon },
  newsletter: { label: TYPE_LABELS.newsletter, icon: NewspaperIcon },
  promotion: { label: TYPE_LABELS.promotion, icon: TagIcon },
};

/** An empty section stays listed and clickable; only its decorative icon is dimmed, so its label and its 0 keep full contrast, and its name says it is empty. */
const DIMMED = "opacity-60";

/** The inside of a sidebar link: icon, label, what is new since the last check (when any) and email count. */
function RowContent({
  icon: Icon,
  label,
  count,
  fresh = 0,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  count: number;
  fresh?: number | undefined;
}) {
  const t = useT();
  const locale = useLocale();
  const dim = count === 0 ? DIMMED : "";
  return (
    <>
      <Icon className={dim} />
      <SidebarMenuLabel>{label}</SidebarMenuLabel>
      {fresh > 0 ? <SidebarMenuNew>{t("new.badge", { count: fresh })}</SidebarMenuNew> : null}
      <SidebarMenuBadge>{count.toLocaleString(locale)}</SidebarMenuBadge>
    </>
  );
}

/** The cleanup types, each with its count (0 when it has no email), in the fixed order of ADR 0016. */
export function TypeItems({
  counts,
  pathname,
  fresh,
  unclassified = 0,
}: {
  counts: Readonly<Partial<Record<EmailType, number>>> | undefined;
  pathname: string;
  /** New since the last check and not opened yet, per type. */
  fresh: Readonly<Partial<Record<EmailType, number>>> | undefined;
  /** Emails with no type yet: said plainly under the types, never counted as one of them. */
  unclassified?: number;
}) {
  const t = useT();
  const rows = CLEANUP_TYPES.map((id) => {
    const count = counts?.[id] ?? 0;
    const label = t(TYPE_NAV[id].label);
    return (
      <SidebarMenuItem key={id} reach="wide">
        <SidebarMenuButton
          asChild
          isActive={pathname === `/type/${id}`}
          tone="muted"
          tooltip={label}
        >
          <Link
            to="/type/$typeId"
            params={{ typeId: id }}
            search={carryAccount}
            aria-label={count === 0 ? t("nav.empty", { name: label }) : undefined}
          >
            <RowContent icon={TYPE_NAV[id].icon} label={label} count={count} fresh={fresh?.[id]} />
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  });
  return (
    <>
      {rows}
      {unclassified > 0 ? (
        <SidebarMenuItem reach="wide">
          <p role="status" className="m-0 px-2 py-1 text-ui text-muted-foreground">
            {t("nav.unclassified", { count: unclassified })}
          </p>
        </SidebarMenuItem>
      ) : null}
    </>
  );
}

/** Every topic that exists, with its count; the group is absent only while no topic exists. */
export function TopicsGroup({
  topics,
  pathname,
}: {
  topics: readonly { id: string; name: string; count: number }[];
  pathname: string;
}) {
  const t = useT();
  if (topics.length === 0) return null;
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{t("nav.topics")}</SidebarGroupLabel>
      <SidebarMenu>
        {topics.map(({ id, name, count }) => (
          <SidebarMenuItem key={id} reach="wide">
            <SidebarMenuButton
              asChild
              isActive={pathname === `/topic/${id}`}
              tone="muted"
              tooltip={name}
            >
              <Link
                to="/topic/$topicId"
                params={{ topicId: id }}
                search={carryAccount}
                aria-label={count === 0 ? t("nav.empty", { name }) : undefined}
              >
                <RowContent icon={HashIcon} label={name} count={count} />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
