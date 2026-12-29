import { SERVICE_LEVELS, type ServiceLevel } from "@pochimail/cleanup/policies/service-level";
import { SERVICE_FILTERS, type ServiceFilter } from "@pochimail/cleanup/use-cases/list-services";
import { DOCUMENT_KINDS, type DocumentKind } from "@pochimail/documents/model/document-kind";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  type ErrorRouteComponent,
  lazyRouteComponent,
  Outlet,
  redirect,
} from "@tanstack/react-router";
import { ACTIVITY_SHOWS } from "#shared/ipc/cleanup-contract.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import { ActivityPage } from "./features/activity/activity-page.tsx";
import { CleanupPage } from "./features/cleanup/cleanup-page.tsx";
import { SectionPage } from "./features/cleanup-section/section-page.tsx";
import { ConnectPage } from "./features/connect/connect-page.tsx";
import { DocumentsPage } from "./features/documents/documents-page.tsx";
import { OnboardingLayout } from "./features/onboarding/onboarding-layout.tsx";
import { OverviewPage } from "./features/overview/overview-page.tsx";
import { ServiceListPage } from "./features/services/service-list-page.tsx";
import { ServicesPage } from "./features/services/services-page.tsx";
import { AppearanceControls } from "./features/settings/appearance-controls.tsx";
import { SettingsPage } from "./features/settings/settings-page.tsx";
import { SetupPage } from "./features/setup/setup-page.tsx";
import { AppFrame } from "./features/shell/app-frame.tsx";
import { ReconnectGate } from "./features/states/reconnect-gate.tsx";
import { TopicPage } from "./features/topic/topic-page.tsx";
import { UpdatesSection } from "./features/updates/updates-section.tsx";
import { isCleanupType } from "./lib/cleanup-types.ts";
import { ErrorScreen } from "./lib/error-screen.tsx";
import type { ActivityShow } from "./lib/query/activity-query.ts";
import { ScanStatusProvider } from "./lib/scan-status.tsx";
import { WhatsNewProvider } from "./lib/whats-new-context.tsx";

type RouterContext = {
  getWorkerClient(): Promise<RpcClient>;
};

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    account?: string;
    kind?: DocumentKind | undefined;
  } => ({
    ...(typeof search.account === "string" && search.account !== ""
      ? { account: search.account }
      : {}),
    kind: DOCUMENT_KINDS.find((kind) => kind === search.kind),
  }),
});

const shellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "shell",
  component: function ShellRoute() {
    return (
      <ScanStatusProvider>
        <WhatsNewProvider>
          <AppFrame />
        </WhatsNewProvider>
      </ScanStatusProvider>
    );
  },
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: async ({ context }) => {
    const client = await context.getWorkerClient();
    const state = await client.call("app.state");
    throw redirect({ to: state.hasConnectedAccount ? "/overview" : "/connect" });
  },
  component: () => null,
});

const onboardingRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "onboarding",
  component: function OnboardingRoute() {
    return <OnboardingLayout controls={<AppearanceControls />} />;
  },
});

const connectRoute = createRoute({
  getParentRoute: () => onboardingRoute,
  path: "/connect",
  validateSearch: (search: Record<string, unknown>): { add?: true } =>
    search.add === true ? { add: true } : {},
  beforeLoad: async ({ context, search }) => {
    if (search.add !== true) return;
    const client = await context.getWorkerClient();
    const state = await client.call("app.state");
    throw state.hasConnectedAccount
      ? redirect({ to: "/settings", search: { add: true } })
      : redirect({ to: "/connect" });
  },
  component: ConnectPage,
});

const setupRoute = createRoute({
  getParentRoute: () => onboardingRoute,
  path: "/setup",
  component: function SetupRoute() {
    return <SetupPage />;
  },
});

const gateRoute = createRoute({
  getParentRoute: () => shellRoute,
  id: "gate",
  component: ReconnectGate,
});

const overviewRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/overview",
  component: OverviewPage,
});

const cleanupRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/cleanup",
  component: CleanupPage,
});

const typeRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/type/$typeId",
  beforeLoad: ({ params, search }) => {
    if (!isCleanupType(params.typeId))
      throw redirect({
        to: "/overview",
        search: search.account === undefined ? {} : { account: search.account },
      });
  },
  component: SectionPage,
});

const topicRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/topic/$topicId",
  component: TopicPage,
});

const documentsRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/documents",
  component: DocumentsPage,
});

const servicesRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/services",
  validateSearch: (
    search: Record<string, unknown>,
  ): { level?: ServiceLevel | undefined; status?: ServiceFilter | undefined } => ({
    level: SERVICE_LEVELS.find((level) => level === search.level),
    status: SERVICE_FILTERS.find((filter) => filter !== "all" && filter === search.status),
  }),
  component: function ServicesRoute() {
    const { level, status = "all" } = servicesRoute.useSearch();
    return level === undefined ? (
      <ServicesPage />
    ) : (
      <ServiceListPage key={level} level={level} show={status} />
    );
  },
});

const activityRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/activity",
  validateSearch: (
    search: Record<string, unknown>,
  ): { show?: ActivityShow | undefined; open?: string | undefined } => {
    const show = ACTIVITY_SHOWS.find((each) => each === search.show);
    return {
      ...(show === undefined ? {} : { show }),
      ...(typeof search.open === "string" && search.open !== "" ? { open: search.open } : {}),
    };
  },
  component: ActivityPage,
});

const settingsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/settings",
  validateSearch: (search: Record<string, unknown>): { add?: true; reconnect?: string } => ({
    ...(search.add === true ? { add: true as const } : {}),
    ...(typeof search.reconnect === "string" ? { reconnect: search.reconnect } : {}),
  }),
  component: () => (
    <SettingsPage>
      <UpdatesSection />
    </SettingsPage>
  ),
});

const galleryRoutes = __POCHIMAIL_GALLERY__
  ? [
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/gallery",
        component: lazyRouteComponent(
          () => import("./features/dev-gallery/dev-gallery-page.tsx"),
          "DevGalleryPage",
        ),
      }),
    ]
  : [];

const routeTree = rootRoute.addChildren([
  indexRoute,
  onboardingRoute.addChildren([connectRoute, setupRoute]),
  shellRoute.addChildren([
    gateRoute.addChildren([
      overviewRoute,
      cleanupRoute,
      typeRoute,
      topicRoute,
      documentsRoute,
      servicesRoute,
      activityRoute,
    ]),
    settingsRoute,
  ]),
  ...galleryRoutes,
]);

const startPath = (): string => (__POCHIMAIL_GALLERY__ ? location.hash.slice(1) : "") || "/";

export type AppRouter = ReturnType<typeof createAppRouter>;

function RouteError({ error, reset }: { error: Error; reset: () => void }) {
  const t = useT();
  return (
    <ErrorScreen
      title={t("shell.error.title")}
      description={t("shell.error.body")}
      details={error.message}
      onRetry={reset}
      className="min-h-full"
    />
  );
}

export const createAppRouter = (
  context: RouterContext,
  options: { initialEntries?: string[] } = {},
) =>
  createRouter({
    routeTree,
    context,
    defaultErrorComponent: RouteError as ErrorRouteComponent,
    history: createMemoryHistory({ initialEntries: options.initialEntries ?? [startPath()] }),
  });

declare module "@tanstack/react-router" {
  interface Register {
    router: AppRouter;
  }
}
