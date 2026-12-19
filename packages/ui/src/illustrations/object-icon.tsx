import { cn } from "@pochimail/ui/lib/utils";
import { Stage, type StageProps } from "./objects";

function ObjectIcon({ className, viewBox = "0 0 110 90", ...props }: StageProps) {
  return (
    <Stage data-slot="object-icon" viewBox={viewBox} className={cn("w-14", className)} {...props} />
  );
}

export { ObjectIcon };
