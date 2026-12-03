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
  /** The issuer's name, as written: the monogram is drawn from it. */
  issuer: string;
};

const iconOf: Record<DocKind, React.ComponentType<{ className?: string }>> = {
  invoice: ReceiptTextIcon,
  payslip: TableIcon,
  contract: FileSignatureIcon,
  id: IdCardIcon,
  ticket: TicketIcon,
  other: FileIcon,
};

const tones = ["bg-ink-1", "bg-ink-2"] as const;

/** Up to two letters: the first letters of the first two words, or the first two letters of a single word. */
function monogramOf(issuer: string): string {
  const words = issuer.trim().split(/\s+/);
  const letters =
    words.length > 1
      ? words.slice(0, 2).map((word) => Array.from(word)[0] ?? "")
      : Array.from(words[0] ?? "").slice(0, 2);
  return letters.join("").toUpperCase();
}

/** The same issuer always gets the same tone, so a list of issuers is told apart without a second color. */
function toneOf(issuer: string): (typeof tones)[number] {
  const sum = Array.from(issuer).reduce((total, char) => total + (char.codePointAt(0) ?? 0), 0);
  return tones[sum % tones.length] as (typeof tones)[number];
}

/** What a document is when its first page is not on this device: a dashed tile with a glyph for its kind and the issuer's monogram. Decorative. */
function DocGlyph({ kind, issuer, className, ...props }: DocGlyphProps) {
  const Icon = iconOf[kind];
  return (
    <span
      data-slot="doc-glyph"
      data-kind={kind}
      aria-hidden="true"
      className={cn(
        "relative inline-grid h-18 w-14 shrink-0 place-items-center rounded-md border border-dashed border-ink-3 bg-ink-5 text-ink-2",
        className,
      )}
      {...props}
    >
      <Icon className="size-5.5" />
      <span
        data-slot="doc-monogram"
        className={cn(
          "absolute -right-2 -bottom-2 grid size-7 place-items-center rounded-full border-2 border-card text-overline font-semibold text-background",
          toneOf(issuer),
        )}
      >
        {monogramOf(issuer)}
      </span>
    </span>
  );
}

export { DocGlyph, type DocGlyphProps };
