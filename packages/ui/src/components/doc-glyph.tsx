import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type DocKind = "invoice" | "payslip" | "contract" | "id" | "ticket" | "other";

type DocGlyphProps = Omit<React.ComponentProps<"span">, "children"> & {
  kind: DocKind;
};

const iconOf: Record<DocKind, IconName> = {
  invoice: "doc",
  payslip: "sheet",
  contract: "contract",
  id: "key",
  ticket: "cal",
  other: "clip",
};

function KindIcon({ kind, className }: { kind: DocKind; className?: string | undefined }) {
  return <Icon name={iconOf[kind]} className={className} />;
}

function DocGlyph({ kind, className, ...props }: DocGlyphProps) {
  return (
    <span
      data-slot="doc-glyph"
      data-kind={kind}
      aria-hidden="true"
      className={cn(
        "inline-grid h-18 w-14 shrink-0 place-items-center rounded-md border border-dashed border-ink-3 bg-ink-5 text-ink-2 forced-colors:border-[CanvasText] forced-colors:text-[CanvasText]",
        className,
      )}
      {...props}
    >
      <KindIcon kind={kind} className="size-5.5" />
    </span>
  );
}

export { DocGlyph, type DocGlyphProps, type DocKind, KindIcon };
