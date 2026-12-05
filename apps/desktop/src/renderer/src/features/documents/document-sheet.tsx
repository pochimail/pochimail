import { DocGlyph, type DocKind } from "@pochimail/ui/components/doc-glyph";
import { DocPreview } from "@pochimail/ui/components/doc-preview";
import { useThumbnail } from "./use-thumbnail.ts";

/** A document's first page when it is on this device (drawn here), else the glyph of its kind with the issuer's monogram. The parent sizes it. */
export function DocumentSheet({
  preview,
  kind,
  issuer,
  width,
  className,
}: {
  readonly preview: { readonly accountId: string; readonly id: string } | null;
  readonly kind: DocKind;
  readonly issuer: string;
  /** Pixels the first page is drawn at, for a sharp image at the size the parent gives. */
  readonly width: number;
  readonly className?: string;
}) {
  const image = useThumbnail(preview, width);
  return image === null ? (
    <DocGlyph kind={kind} issuer={issuer} className={className} />
  ) : (
    <DocPreview className={className}>
      <img src={image} alt="" />
    </DocPreview>
  );
}
