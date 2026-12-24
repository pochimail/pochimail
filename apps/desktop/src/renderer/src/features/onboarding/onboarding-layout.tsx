import { Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import { type ReactNode, useEffect, useRef } from "react";

export function OnboardingLayout({ controls }: { controls?: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const router = useRouter();
  const content = useRef<HTMLDivElement>(null);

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
    <div className="@container relative flex min-h-full flex-col bg-card">
      {controls === undefined ? null : (
        <header className="absolute top-3 right-4 z-10 @max-phone:right-3">{controls}</header>
      )}
      <main className="flex w-full flex-1 flex-col">
        <div
          key={pathname}
          ref={content}
          className="animate-screen-in motion-reduce:animate-none flex w-full flex-1 flex-col [&_h1]:outline-none"
        >
          <Outlet />
        </div>
      </main>
    </div>
  );
}
