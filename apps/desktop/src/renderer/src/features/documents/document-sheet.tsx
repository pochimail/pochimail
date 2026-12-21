import { DocGlyph, type DocKind } from "@pochimail/ui/components/doc-glyph";
import { DocPreview } from "@pochimail/ui/components/doc-preview";
import { useThumbnail } from "./use-thumbnail.ts";

export function DocumentSheet({
  preview,
  kind,
  width,
  className,
}: {
  readonly preview: { readonly accountId: string; readonly id: string } | null;
  readonly kind: DocKind;
  readonly width: number;
  readonly className?: string;
}) {
  const image = useThumbnail(preview, width);
  return image === null ? (
    <DocGlyph kind={kind} className={className} />
  ) : (
    <DocPreview className={className}>
      <img src={image} alt="" />
    </DocPreview>
  );
}
