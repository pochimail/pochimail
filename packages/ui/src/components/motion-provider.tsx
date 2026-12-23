import { AnimationsContext } from "@pochimail/ui/hooks/use-motion";
import * as React from "react";

function MotionProvider({
  animations = true,
  children,
}: {
  animations?: boolean;
  children: React.ReactNode;
}) {
  React.useEffect(() => {
    const root = document.documentElement;
    if (animations) root.removeAttribute("data-animations");
    else root.setAttribute("data-animations", "off");
    return () => root.removeAttribute("data-animations");
  }, [animations]);
  return <AnimationsContext value={animations ? "full" : "reduced"}>{children}</AnimationsContext>;
}

export { MotionProvider };
