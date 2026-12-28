import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { Mascot } from "@pochimail/ui/components/mascot";
import {
  Sidebar,
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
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
import { Link, Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { useBackNavigation } from "#renderer/lib/use-back-navigation.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useTopics } from "#renderer/lib/use-topics.ts";
import { useWhatsNew } from "#renderer/lib/whats-new-context.tsx";
import { AccountMenu } from "./account-menu.tsx";
import { CleanupItem, DocumentsItem, TopicsGroup } from "./mail-nav.tsx";
import { ModelNotice } from "./model-notice.tsx";
import { ScanFooter } from "./scan-footer.tsx";
import { ScanNotice } from "./scan-notice.tsx";
import { WhatsNewToast } from "./whats-new-toast.tsx";

type NavTarget = "/overview" | "/services" | "/activity" | "/settings";

function NavItem({
  to,
  label,
  icon,
  active,
}: {
  to: NavTarget;
  label: string;
  icon: IconName;
  active: string;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active === to} tooltip={label}>
        <Link to={to} search={carryAccount}>
          <Icon name={icon} />
          <SidebarMenuLabel>{label}</SidebarMenuLabel>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

const groupOf = (search: object | undefined) =>
  search !== undefined && "level" in search ? search.level : undefined;

export function AppFrame() {
  const t = useT();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { accountIds, loaded } = useSelectedAccounts();

  const topics = useTopics(accountIds, loaded).data ?? [];
  const fresh = useWhatsNew().news?.types;
  const router = useRouter();
  const screen = useRef<HTMLDivElement>(null);
  useBackNavigation();

  useEffect(
    () =>
      router.subscribe("onRendered", ({ fromLocation, toLocation, pathChanged }) => {
        // A services group is its own screen on the same path.
        const groupChanged = groupOf(fromLocation?.search) !== groupOf(toLocation.search);
        if ((pathChanged || groupChanged) && screen.current !== null) screen.current.scrollTop = 0;
      }),
    [router],
  );

  return (
    <SidebarProvider>
      <SidebarLayout>
        <Sidebar>
          <SidebarHeader>
            <SidebarBrand>
              <Mascot size="mini" className="w-7" />
              <span className="@min-phone:@max-desktop:sr-only">{t("nav.brand")}</span>
            </SidebarBrand>
            <AccountMenu />
          </SidebarHeader>
          <SidebarContent aria-label={t("nav.label")}>
            <SidebarGroup>
              <SidebarMenu>
                <NavItem
                  to="/overview"
                  label={t("overview.title")}
                  icon="overview"
                  active={pathname}
                />
                <CleanupItem pathname={pathname} fresh={fresh} />
                <DocumentsItem pathname={pathname} />
                <NavItem
                  to="/services"
                  label={t("services.title")}
                  icon="services"
                  active={pathname}
                />
                <NavItem
                  to="/activity"
                  label={t("activity.title")}
                  icon="activity"
                  active={pathname}
                />
                <NavItem
                  to="/settings"
                  label={t("settings.title")}
                  icon="settings"
                  active={pathname}
                />
              </SidebarMenu>
            </SidebarGroup>
            <TopicsGroup topics={topics} pathname={pathname} />
          </SidebarContent>
          <SidebarFooter>
            <ScanFooter accountIds={accountIds} />
          </SidebarFooter>
        </Sidebar>
        <SidebarInset ref={screen}>
          {pathname !== "/overview" && <ScanNotice accountIds={accountIds} />}
          {pathname !== "/settings" && <ModelNotice />}
          <div key={pathname} className="animate-screen-in fill-mode-backwards">
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarLayout>
      <WhatsNewToast />
    </SidebarProvider>
  );
}
