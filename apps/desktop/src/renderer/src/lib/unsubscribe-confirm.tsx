import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { InlineConfirm } from "./protected-confirm.tsx";

const takeFocus = (button: HTMLButtonElement | null) => button?.focus();

export function UnsubscribeConfirm({
  title,
  action,
  senders,
  moving,
  ready,
  onCancel,
  onConfirm,
}: {
  readonly title: string;
  readonly action: string;
  /** Lists left, which cannot be undone. */
  readonly senders: number;
  /** Whether emails move too, which can be undone. */
  readonly moving: boolean;
  readonly ready: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}) {
  const t = useT();
  return (
    <InlineConfirm className="justify-end">
      <p className="m-0 w-full text-body">
        <strong className="block font-semibold">{title}</strong>
        {t("section.confirm.unsubscribe", { count: senders })}
        {moving && <span className="block">{t("section.confirm.moved")}</span>}
      </p>
      <Button ref={takeFocus} variant="secondary" onClick={onCancel}>
        {t("review.confirm.cancel")}
      </Button>
      <Button variant="destructive" disabled={!ready} onClick={onConfirm}>
        {action}
      </Button>
    </InlineConfirm>
  );
}
