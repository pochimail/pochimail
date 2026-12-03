import { Mascot } from "@pochimail/ui/components/mascot";
import { useMotionEnabled } from "@pochimail/ui/hooks/use-motion";
import { MOTION, PEEK_SPRING } from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import { animate } from "motion/react";
import * as React from "react";

type PochiPeekLift = "rest" | "raised" | "up";

/** How far Pochi sits below the top of his box: the box clips him, so more means less of him shows. */
const LIFT_PX: Record<PochiPeekLift, number> = { rest: 7, raised: 3, up: 2 };
const BOB_PX = 1.5;

type PochiPeekProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** Reading with his glasses, or happy once something is done. */
  pose: "reading" | "happy";
  /** `rest` peeks in; `raised` slides up a few px (hover); `up` is fully there (scanning, done). */
  lift: PochiPeekLift;
  /** A slow bob, while something runs. */
  bobbing?: boolean;
};

/**
 * Pochi peeking over the top edge of the control he is placed on (the parent must be `relative`). Decorative: he adds no
 * information a screen reader needs. Slides with a spring; with Animations off or reduced motion he is static.
 */
function PochiPeek({ pose, lift, bobbing = false, className, ...props }: PochiPeekProps) {
  const body = React.useRef<HTMLSpanElement>(null);
  const motionEnabled = useMotionEnabled();
  const y = LIFT_PX[lift];

  React.useEffect(() => {
    const el = body.current;
    if (!el) return;
    if (!motionEnabled) {
      el.style.transform = `translateY(${y}px)`;
      return;
    }
    let cancelled = false;
    let bob: { stop: () => void } | undefined;
    const slide = animate(el, { y }, { type: "spring", ...PEEK_SPRING });
    if (bobbing)
      void slide.then(() => {
        if (cancelled) return;
        bob = animate(
          el,
          { y: [y, y - BOB_PX, y] },
          {
            duration: MOTION.peekBobMs / 1000,
            ease: "easeInOut",
            repeat: Number.POSITIVE_INFINITY,
          },
        );
      });
    return () => {
      cancelled = true;
      slide.stop();
      bob?.stop();
    };
  }, [motionEnabled, y, bobbing]);

  return (
    <span
      data-slot="pochi-peek"
      data-lift={lift}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute right-3 bottom-full block h-8 w-10 overflow-hidden",
        className,
      )}
      {...props}
    >
      <span ref={body} className="block" style={{ transform: `translateY(${y}px)` }}>
        <Mascot pose={pose} size="xs" />
      </span>
    </span>
  );
}

export { PochiPeek, type PochiPeekLift };
