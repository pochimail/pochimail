import { AnimationsContext } from "@pochimail/ui/hooks/use-motion";
import { type ReactNode, use } from "react";

export function Still({
  when,
  children,
}: {
  readonly when: boolean;
  readonly children: ReactNode;
}) {
  const motion = use(AnimationsContext);
  return <AnimationsContext value={when ? "still" : motion}>{children}</AnimationsContext>;
}
