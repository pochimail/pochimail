import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import { type ReactNode, useEffect, useId, useRef } from "react";

const STEPS = ["/connect", "/setup", "/overview"] as const;

export function OnboardingLayout({ controls }: { controls?: ReactNode }) {
  const t = useT();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const adding = useRouterState({ select: (state) => state.location.search.add === true });
  const current = Math.max((STEPS as readonly string[]).indexOf(pathname), 0) + 1;
  const router = useRouter();
  const content = useRef<HTMLDivElement>(null);
  const progressId = useId();

  useEffect(
    () =>
      router.subscribe("onRendered", ({ pathChanged }) => {
        if (!pathChanged) return;
        const heading = content.current?.querySelector("h1");
        heading?.setAttribute("tabindex", "-1");
        heading?.focus();
      }),
    [router],
  );

  return (
    <div className="@container flex min-h-full flex-col">
      <header className="relative flex h-11 items-center justify-center">
        {controls === undefined ? null : (
          <div className="absolute right-4 top-1/2 -translate-y-1/2">{controls}</div>
        )}
        {adding ? null : (
          <div className="flex items-center gap-2">
            <ol aria-labelledby={progressId} className="m-0 flex list-none items-center gap-2 p-0">
              {STEPS.map((path, position) => (
                <li
                  key={path}
                  aria-current={position + 1 === current ? "step" : undefined}
                  className={cn(
                    "h-1 w-6 rounded-full transition-colors duration-(--duration-panel) ease-(--ease-out) motion-reduce:transition-none",
                    position < current ? "bg-foreground" : "bg-border",
                  )}
                />
              ))}
            </ol>
            <p id={progressId} className="text-ui text-muted-foreground">
              {t("onboarding.progress", { current, total: STEPS.length })}
            </p>
          </div>
        )}
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 pb-12 pt-4 @phone:px-8 @max-phone:pb-6 @max-phone:pt-2">
        <div
          key={pathname}
          ref={content}
          className={cn(
            "animate-screen-in motion-reduce:animate-none flex w-full flex-col items-center text-center [&_h1]:outline-none",
          )}
        >
          <Outlet />
        </div>
      </main>
    </div>
  );
}
