import { Monogram } from "@pochimail/ui/components/monogram";
import { cn } from "@pochimail/ui/lib/utils";
import {
  FileIcon,
  FileSignatureIcon,
  IdCardIcon,
  ReceiptTextIcon,
  TableIcon,
  TicketIcon,
} from "lucide-react";
import type * as React from "react";

type DocKind = "invoice" | "payslip" | "contract" | "id" | "ticket" | "other";

type DocGlyphProps = Omit<React.ComponentProps<"span">, "children"> & {
  kind: DocKind;
  issuer?: string | undefined;
};

const iconOf: Record<DocKind, React.ComponentType<{ className?: string | undefined }>> = {
  invoice: ReceiptTextIcon,
  payslip: TableIcon,
  contract: FileSignatureIcon,
  id: IdCardIcon,
  ticket: TicketIcon,
  other: FileIcon,
};

function KindIcon({ kind, className }: { kind: DocKind; className?: string | undefined }) {
  const Icon = iconOf[kind];
  return <Icon className={className} />;
}

function DocGlyph({ kind, issuer = "", className, ...props }: DocGlyphProps) {
  return (
    <span
      data-slot="doc-glyph"
      data-kind={kind}
      aria-hidden="true"
      className={cn(
        "relative inline-grid h-18 w-14 shrink-0 place-items-center rounded-md border border-dashed border-ink-3 bg-ink-5 text-ink-2 forced-colors:border-[CanvasText] forced-colors:text-[CanvasText]",
        className,
      )}
      {...props}
    >
      <KindIcon kind={kind} className="size-5.5" />
      <Monogram issuer={issuer} className="absolute -right-2 -bottom-2" />
    </span>
  );
}

export { DocGlyph, type DocGlyphProps, type DocKind, KindIcon };
