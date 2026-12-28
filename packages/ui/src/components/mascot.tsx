import { useLoopsEnabled, useMotionEnabled } from "@pochimail/ui/hooks/use-motion";
import { Pochi, type PochiPose, PochiStill } from "@pochimail/ui/illustrations/pochi";
import { MOTION } from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

const idlePoses = ["glance", "nod", "tilt"] as const;
const [firstIdlePose] = idlePoses;
type MascotIdlePose = (typeof idlePoses)[number];
const idlePoseClasses: Record<MascotIdlePose, string> = {
  glance: "animate-pochi-glance",
  nod: "animate-pochi-nod",
  tilt: "animate-pochi-tilt",
};

function useMascotIdle(enabled: boolean): MascotIdlePose | null {
  const [pose, setPose] = React.useState<MascotIdlePose | null>(null);

  React.useEffect(() => {
    if (!enabled) {
      setPose(null);
      return;
    }

    let next: ReturnType<typeof setTimeout> | undefined;
    let reset: ReturnType<typeof setTimeout> | undefined;

    const schedule = () => {
      const gap =
        MOTION.mascotIdleMinGapMs +
        Math.random() * (MOTION.mascotIdleMaxGapMs - MOTION.mascotIdleMinGapMs);
      next = setTimeout(() => {
        setPose(idlePoses[Math.floor(Math.random() * idlePoses.length)] ?? firstIdlePose);
        reset = setTimeout(() => {
          setPose(null);
          schedule();
        }, MOTION.mascotIdleMs);
      }, gap);
    };

    schedule();
    return () => {
      if (next !== undefined) clearTimeout(next);
      if (reset !== undefined) clearTimeout(reset);
    };
  }, [enabled]);

  return pose;
}

const mascotVariants = cva("block h-auto select-none", {
  variants: {
    size: { mini: "w-6", xs: "w-10", sm: "w-16", md: "w-32", lg: "w-60" },
  },
  defaultVariants: { size: "md" },
});

type MascotProps = Omit<React.ComponentProps<"span">, "children"> &
  VariantProps<typeof mascotVariants> & {
    pose?: PochiPose;
    animations?: boolean;
    reaction?: "found";
    alt?: string;
  };

function Mascot({
  pose = "idle",
  size,
  animations,
  reaction,
  alt = "",
  className,
  style,
  ...props
}: MascotProps) {
  const animationsEnabled = useMotionEnabled(animations);
  const breathing = useLoopsEnabled(animations);
  const idle = useMascotIdle(animationsEnabled);

  const found = reaction === "found" && animationsEnabled;

  return (
    <span
      data-slot="mascot"
      data-pose={pose}
      data-animated={animationsEnabled ? "true" : "false"}
      data-reaction={found ? "found" : undefined}
      {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}
      className={cn(
        mascotVariants({ size }),
        "relative inline-flex origin-bottom",
        found && "animate-pochi-found",
        className,
      )}
      style={{ transformOrigin: found ? "50% 95%" : "50% 92%", ...style }}
      {...props}
    >
      <span
        data-slot="mascot-idle"
        data-idle={idle ?? undefined}
        className={cn("relative block", idle && idlePoseClasses[idle])}
        style={{ transformOrigin: "50% 82%" }}
      >
        <span
          data-slot="mascot-breathe"
          className={cn("relative block", breathing && "animate-pochi-breathe")}
          style={{ transformOrigin: "50% 92%" }}
        >
          {size === "mini" ? (
            <>
              <PochiStill pose={pose} theme="light" className="dark:hidden" />
              <PochiStill pose={pose} theme="dark" className="hidden dark:block" />
            </>
          ) : (
            <Pochi pose={pose} />
          )}
        </span>
      </span>
    </span>
  );
}

export { Mascot, type MascotProps, mascotVariants };
