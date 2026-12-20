import { Mascot } from "@pochimail/ui/components/mascot";
import {
  Sidebar,
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarLayout,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuLabel,
  SidebarProvider,
} from "@pochimail/ui/components/sidebar";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { LayoutGridIcon, PaperclipIcon, SettingsIcon, Undo2Icon } from "lucide-react";
import type { ComponentType } from "react";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useTopics } from "#renderer/lib/use-topics.ts";
import { useWhatsNew } from "#renderer/lib/whats-new-context.tsx";
import { AccountMenu } from "./account-menu.tsx";
import { CleanupItem, TopicsGroup } from "./mail-nav.tsx";
import { ScanFooter } from "./scan-footer.tsx";
import { useRefreshCategoriesWhileScanning } from "./use-refresh-categories-while-scanning.ts";
import { WhatsNewToast } from "./whats-new-toast.tsx";

type NavTarget = "/overview" | "/documents" | "/activity" | "/settings";

function NavItem({
  to,
  label,
  icon: Icon,
  active,
}: {
  to: NavTarget;
  label: string;
  icon: ComponentType;
  active: string;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active === to} tooltip={label}>
        <Link to={to} search={carryAccount}>
          <Icon />
          <SidebarMenuLabel>{label}</SidebarMenuLabel>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppFrame() {
  const t = useT();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { list: accountList, accountIds, loaded } = useSelectedAccounts();

  const topics = useTopics(accountIds, loaded).data ?? [];
  const fresh = useWhatsNew().news?.types;
  useRefreshCategoriesWhileScanning(accountList);

  return (
    <SidebarProvider>
      <SidebarLayout>
        <Sidebar>
          <SidebarHeader>
            <SidebarBrand className="flex items-center gap-2">
              <Mascot size="mini" className="w-8" data-hover-pochi="" />
              {t("nav.brand")}
            </SidebarBrand>
            <AccountMenu />
          </SidebarHeader>
          <SidebarContent aria-label={t("nav.label")}>
            <SidebarGroup>
              <SidebarMenu>
                <NavItem
                  to="/overview"
                  label={t("overview.title")}
                  icon={LayoutGridIcon}
                  active={pathname}
                />
                <CleanupItem pathname={pathname} fresh={fresh} />
              </SidebarMenu>
            </SidebarGroup>
            <TopicsGroup topics={topics} pathname={pathname} />
            <SidebarGroup>
              <SidebarGroupLabel>{t("nav.tools")}</SidebarGroupLabel>
              <SidebarMenu>
                <NavItem
                  to="/documents"
                  label={t("documents.title")}
                  icon={PaperclipIcon}
                  active={pathname}
                />
                <NavItem
                  to="/activity"
                  label={t("activity.title")}
                  icon={Undo2Icon}
                  active={pathname}
                />
                <NavItem
                  to="/settings"
                  label={t("settings.title")}
                  icon={SettingsIcon}
                  active={pathname}
                />
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <ScanFooter accountIds={accountIds} />
          </SidebarFooter>
        </Sidebar>
        <SidebarInset>
          <div key={pathname} className="animate-screen-in fill-mode-backwards">
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarLayout>
      <WhatsNewToast />
    </SidebarProvider>
  );
}
