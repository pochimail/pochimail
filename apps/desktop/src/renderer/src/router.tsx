import { DOCUMENT_KINDS, type DocumentKind } from "@pochimail/documents/model/document-kind";
import type { MascotPose } from "@pochimail/ui/components/mascot";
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
import type { RpcClient } from "#shared/ipc/client.ts";
import { ActivityPage } from "./features/activity/activity-page.tsx";
import { SectionPage } from "./features/cleanup-section/section-page.tsx";
import { ConnectPage } from "./features/connect/connect-page.tsx";
import { DocumentsPage } from "./features/documents/documents-page.tsx";
import { OnboardingLayout } from "./features/onboarding/onboarding-layout.tsx";
import { OverviewPage } from "./features/overview/overview-page.tsx";
import { useAppearance } from "./features/settings/appearance.tsx";
import { AppearanceControls } from "./features/settings/appearance-controls.tsx";
import { SettingsPage } from "./features/settings/settings-page.tsx";
import { SetupPage } from "./features/setup/setup-page.tsx";
import { AppFrame } from "./features/shell/app-frame.tsx";
import { ReconnectGate } from "./features/states/reconnect-gate.tsx";
import { TopicPage } from "./features/topic/topic-page.tsx";
import { UpdatesSection } from "./features/updates/updates-section.tsx";
import { WelcomePage } from "./features/welcome/welcome-page.tsx";
import { ErrorScreen } from "./lib/error-screen.tsx";
import { isReviewFilter, type ReviewFilter } from "./lib/review-filter.ts";
import { ScanStatusProvider } from "./lib/scan-status.tsx";

export type RouterContext = {
  getWorkerClient(): Promise<RpcClient>;
};

/** Pochi's resting pose follows the theme on screen (System resolved against the OS); active poses are chosen by the screen. */
function useIdlePose(): MascotPose {
  const { resolvedTheme } = useAppearance();
  return resolvedTheme === "dark" ? "night" : "default";
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  // The account selection (switcher) and the Review list live in the URL, so neither is kept in component state.
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    account?: string;
    review?: ReviewFilter | undefined;
    kind?: DocumentKind | undefined;
    year?: string | undefined;
  } => ({
    ...(typeof search.account === "string" && search.account !== ""
      ? { account: search.account }
      : {}),
    review:
      typeof search.review === "string" && isReviewFilter(search.review)
        ? search.review
        : undefined,
    kind: DOCUMENT_KINDS.find((kind) => kind === search.kind),
    year: typeof search.year === "string" && /^\d{4}$/.test(search.year) ? search.year : undefined,
  }),
});

// Every screen after onboarding shares one frame (sidebar / rail / tabs); it never remounts between them.
const shellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "shell",
  component: function ShellRoute() {
    return (
      <ScanStatusProvider>
        <AppFrame pose={useIdlePose()} />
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
    throw redirect({ to: state.hasConnectedAccount ? "/overview" : "/welcome" });
  },
  component: () => null,
});

const onboardingRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "onboarding",
  component: function OnboardingRoute() {
    return <OnboardingLayout controls={<AppearanceControls />} pose={useIdlePose()} />;
  },
});

const welcomeRoute = createRoute({
  getParentRoute: () => onboardingRoute,
  path: "/welcome",
  component: WelcomePage,
});

const connectRoute = createRoute({
  getParentRoute: () => onboardingRoute,
  path: "/connect",
  component: function ConnectRoute() {
    return <ConnectPage pose={useIdlePose()} />;
  },
});

const setupRoute = createRoute({
  getParentRoute: () => onboardingRoute,
  path: "/setup",
  component: function SetupRoute() {
    return <SetupPage pose={useIdlePose()} />;
  },
});

// Settings stays outside the gate: it is where an account that lost access is reconnected or removed.
const gateRoute = createRoute({
  getParentRoute: () => shellRoute,
  id: "gate",
  component: ReconnectGate,
});

const overviewRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/overview",
  // The tab belongs to this screen alone: no other route knows it, and links from here do not carry it.
  validateSearch: (search: Record<string, unknown>): { tab?: "mailbox" } =>
    search.tab === "mailbox" ? { tab: "mailbox" } : {},
  component: OverviewPage,
});

const typeRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/type/$typeId",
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

const activityRoute = createRoute({
  getParentRoute: () => gateRoute,
  path: "/activity",
  component: ActivityPage,
});

const settingsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/settings",
  component: () => (
    <SettingsPage>
      <UpdatesSection />
    </SettingsPage>
  ),
});

// Dev and E2E builds only: __POCHIMAIL_GALLERY__ is a build-time literal, so a production bundle drops this branch and the gallery chunk.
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
  onboardingRoute.addChildren([welcomeRoute, connectRoute, setupRoute]),
  shellRoute.addChildren([
    gateRoute.addChildren([overviewRoute, typeRoute, topicRoute, documentsRoute, activityRoute]),
    settingsRoute,
  ]),
  ...galleryRoutes,
]);

// Dev and E2E builds: the in-memory router starts where the page URL's hash says, so a test can open any screen (a production bundle always starts at "/").
const startPath = (): string => (__POCHIMAIL_GALLERY__ ? location.hash.slice(1) : "") || "/";

export type AppRouter = ReturnType<typeof createAppRouter>;

/** A screen that throws shows the shared error page inside the frame instead of the library's unstyled default. */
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

/** Creates the renderer router. File-based loading (file://) has no server, so it uses in-memory history. */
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
