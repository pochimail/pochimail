import { Outlet, useRouter } from "@tanstack/react-router";
import { type ReactNode, useEffect, useRef } from "react";

export function OnboardingLayout({ controls }: { controls?: ReactNode }) {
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
        <div ref={content} className="flex w-full flex-1 flex-col [&_h1]:outline-none">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
