import { Mascot, type MascotPose, type MascotProps } from "@pochimail/ui/components/mascot";
import { useMotionEnabled } from "@pochimail/ui/hooks/use-motion";
import {
  MOTION,
  MOTION_EASE,
  MOTION_FADE_EASE,
  MOTION_SPRING,
  transition,
} from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type PochiState = "idle" | "lookToward" | "thinking" | "celebrate" | "sleepy";

type PochiPresenceProps = Omit<React.ComponentProps<"span">, "children"> &
  Pick<MascotProps, "size" | "animations"> &
  (
    | {
        state: "lookToward" /** Degrees toward the thing Pochi talks about: positive leans right. */;
        lean: number;
      }
    | { state?: Exclude<PochiState, "lookToward">; lean?: never }
  );

const poseOf: Record<PochiState, MascotPose> = {
  idle: "default",
  lookToward: "default",
  thinking: "reading",
  celebrate: "happy",
  sleepy: "happy",
};

const poses = [...new Set(Object.values(poseOf))];

const bodyAnimation: Record<PochiState, string | undefined> = {
  idle: "animate-presence-breathe",
  lookToward: "animate-presence-breathe",
  thinking: "animate-presence-sway",
  celebrate: "animate-presence-hop",
  sleepy: "animate-presence-breathe-slow",
};

const MAX_LEAN = 11;

/** The wrapper's transform for a state, or nothing when he stands upright. */
function tiltOf(state: PochiState, lean: number | undefined): string | undefined {
  if (state === "sleepy") return "rotate(-4deg) translateY(2px)";
  if (state !== "lookToward") return undefined;
  return `rotate(${Math.max(-MAX_LEAN, Math.min(MAX_LEAN, lean ?? 0))}deg)`;
}

/**
 * Pochi, present on a screen: breathing at rest, leaning toward what he talks about, thinking, celebrating, sleepy. Poses cross-fade.
 * With Animations off or reduced motion he is upright and still, and only the pose fades. Decorative: his state is told in text.
 */
function PochiPresence({
  state = "idle",
  lean,
  size,
  animations,
  className,
  style,
  ...props
}: PochiPresenceProps) {
  const motion = useMotionEnabled(animations);
  const pose = poseOf[state];
  const tilt = tiltOf(state, lean);

  return (
    <span
      data-slot="pochi-presence"
      data-state={state}
      data-animated={motion ? "true" : "false"}
      aria-hidden="true"
      className={cn("relative inline-block", className)}
      style={{
        transformOrigin: "50% 100%",
        ...(motion
          ? {
              transform: tilt,
              transition: transition({
                property: "transform",
                ms: tilt ? MOTION.presenceLookMs : MOTION.presenceLookReturnMs,
                ease: tilt ? MOTION_SPRING : MOTION_EASE,
              }),
            }
          : {}),
        ...style,
      }}
      {...props}
    >
      <span
        data-slot="pochi-presence-body"
        className={cn("relative block", motion && bodyAnimation[state])}
        style={{ transformOrigin: "50% 100%" }}
      >
        {poses.map((each, index) => (
          <Mascot
            key={each}
            pose={each}
            size={size}
            animations={false}
            className={index > 0 ? "absolute inset-0" : undefined}
            style={{
              opacity: each === pose ? 1 : 0,
              transition: transition({
                property: "opacity",
                ms: MOTION.presencePoseFadeMs,
                ease: MOTION_FADE_EASE,
              }),
            }}
          />
        ))}
      </span>
    </span>
  );
}

export { PochiPresence, type PochiPresenceProps, type PochiState };
