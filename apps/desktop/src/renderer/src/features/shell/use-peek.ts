import type { PochiPeekLift } from "@pochimail/ui/components/pochi-peek";
import { MOTION } from "@pochimail/ui/lib/motion";
import { useEffect, useRef, useState } from "react";
import type { ScanDockState } from "./use-scan-dock.ts";

type Peek = { pose: "reading" | "happy"; lift: PochiPeekLift; bobbing: boolean };

/** What Pochi does at the Scan control: peeks in, rises on hover, reads while scanning, smiles briefly when it is done. */
export function usePeek(phase: ScanDockState["phase"], hovered: boolean): Peek {
  const [celebrating, setCelebrating] = useState(false);
  const before = useRef(phase);
  useEffect(() => {
    const wasScanning = before.current === "running" || before.current === "paused";
    before.current = phase;
    // Only a scan that just finished is celebrated; a dock that starts in Done (or comes back to it) stays calm.
    if (phase !== "done" || !wasScanning) {
      setCelebrating(false);
      return;
    }
    setCelebrating(true);
    const timer = setTimeout(() => setCelebrating(false), MOTION.peekHappyMs);
    return () => clearTimeout(timer);
  }, [phase]);
  if (phase === "running" || phase === "paused")
    return { pose: "reading", lift: "up", bobbing: phase === "running" };
  if (celebrating) return { pose: "happy", lift: "up", bobbing: false };
  return { pose: "reading", lift: hovered ? "raised" : "rest", bobbing: false };
}
