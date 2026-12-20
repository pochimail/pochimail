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
import { Link } from "@tanstack/react-router";
import { ArchiveIcon, HashIcon, PaperclipIcon } from "lucide-react";
import type { ComponentType } from "react";
import { CLEANUP_TYPES } from "#renderer/lib/cleanup-types.ts";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";

const DIMMED = "opacity-60";

function RowContent({
  icon: Icon,
  label,
  count,
  fresh = 0,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  count: number | undefined;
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
      {count === undefined ? null : (
        <SidebarMenuBadge>{count.toLocaleString(locale)}</SidebarMenuBadge>
      )}
    </>
  );
}

export function CleanupItem({
  pathname,
  fresh,
}: {
  pathname: string;
  fresh: Readonly<Partial<Record<EmailType, number>>> | undefined;
}) {
  const t = useT();
  const moves = useCleanupMoves();
  const label = t("nav.cleanUp");
  const count = moves.status === "ready" ? moves.cleanup.cleared : undefined;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={pathname === "/cleanup" || pathname.startsWith("/type/")}
        tooltip={label}
      >
        <Link
          to="/cleanup"
          search={carryAccount}
          aria-label={count === 0 ? t("nav.empty", { name: label }) : undefined}
        >
          <RowContent
            icon={ArchiveIcon}
            label={label}
            count={count}
            fresh={CLEANUP_TYPES.reduce((total, type) => total + (fresh?.[type] ?? 0), 0)}
          />
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function DocumentsItem({ pathname }: { pathname: string }) {
  const t = useT();
  const moves = useCleanupMoves();
  const label = t("documents.title");
  const count = moves.status === "ready" ? moves.cleanup.unsaved : undefined;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={pathname === "/documents"} tooltip={label}>
        <Link to="/documents" search={carryAccount}>
          <RowContent icon={PaperclipIcon} label={label} count={count} />
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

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
